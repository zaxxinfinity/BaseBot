/*
 Base : ZynnShima
 Type : Plugins ESM
 Bahasa : TypeScript

BASE FREE JANGAN DIJUAL BELIKAN!!
*/

import axios from 'axios'
import * as cheerio from 'cheerio'
import { spawn } from 'child_process'
import { mkdtemp, readdir, readFile, rm, stat } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

export async function scrapeTikTok(url: string) {
	const res = await axios.post(
		'https://www.tikwm.com/api/',
		new URLSearchParams({ url, count: '12', cursor: '0', web: '1', hd: '1' }),
		{
			headers: {
				'Content-Type': 'application/x-www-form-urlencoded',
				'User-Agent': UA,
			},
			timeout: 20000,
		}
	)

	const json = res.data
	if (!json || json.code !== 0 || !json.data) {
		throw new Error(json?.msg || 'Gagal mengambil data TikTok')
	}

	const d = json.data
	const fix = (u: string | undefined) => (!u ? null : u.startsWith('http') ? u : `https://www.tikwm.com${u.startsWith('/') ? '' : '/'}${u}`)

	return {
		id: d.id,
		title: d.title || '',
		author: d.author?.nickname || d.author?.unique_id || 'Unknown',
		username: d.author?.unique_id || '',
		duration: d.duration || 0,
		plays: d.play_count || 0,
		likes: d.digg_count || 0,
		comments: d.comment_count || 0,
		shares: d.share_count || 0,
		images: Array.isArray(d.images) ? d.images.map(fix).filter(Boolean) : [],
		video: fix(d.hdplay) || fix(d.play) || fix(d.wmplay),
		audio: fix(d.music) || fix(d.music_info?.play),
	}
}

export async function scrapeInstagram(url: string) {
	const form = new URLSearchParams({
		q: url,
		t: 'media',
		lang: 'en',
	})

	const res = await axios.post('https://v3.saveig.app/api/ajaxSearch', form, {
		headers: {
			'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
			'User-Agent': UA,
			Origin: 'https://saveig.app',
			Referer: 'https://saveig.app/',
			'X-Requested-With': 'XMLHttpRequest',
		},
		timeout: 20000,
	})

	const html = res.data?.data
	if (!html) {
		throw new Error('Media Instagram tidak ditemukan atau akun bersifat privat')
	}

	const $ = cheerio.load(html)
	const results: { type: 'video' | 'image'; url: string }[] = []

	$('.download-items').each((_idx, el) => {
		const link = $(el).find('.download-items__btn a').attr('href')
		if (!link) return
		const btnText = $(el).find('.download-items__btn a').text().toLowerCase()
		const isPhoto = btnText.includes('photo') || btnText.includes('image') || /\.(jpg|jpeg|png|webp)(\?|$)/i.test(link)
		results.push({
			type: isPhoto ? 'image' : 'video',
			url: link,
		})
	})

	if (!results.length) {
		throw new Error('Tidak ada tautan unduhan Instagram yang ditemukan')
	}

	return results
}

export async function scrapeFacebook(fbUrl: string) {
	const { data: htmlPage } = await axios.get('https://fbdownloader.to/id', {
		headers: {
			'User-Agent': UA,
			'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8',
		},
		timeout: 20000,
	})

	const match = String(htmlPage).match(/k_exp="(.*?)".*?k_token="(.*?)"/s)
	if (!match) throw new Error('Token Facebook downloader tidak ditemukan')

	const payload = new URLSearchParams({
		k_exp: match[1],
		k_token: match[2],
		p: 'home',
		q: fbUrl,
		lang: 'id',
		v: 'v2',
		W: '',
	})

	const { data } = await axios.post('https://fbdownloader.to/api/ajaxSearch', payload, {
		headers: {
			'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
			'User-Agent': UA,
			'X-Requested-With': 'XMLHttpRequest',
			Origin: 'https://fbdownloader.to',
			Referer: 'https://fbdownloader.to/id',
		},
		timeout: 20000,
	})

	if (!data?.data) throw new Error('Gagal mengambil data video Facebook')

	const $ = cheerio.load(data.data)
	const downloads: { quality: string; url: string }[] = []

	$('table tr').each((_i, row) => {
		const quality = $(row).find('.video-quality').text().trim()
		const link = $(row).find('a').attr('href') || $(row).find('button').attr('data-videourl')
		if (quality && link && /^https?:\/\//i.test(link)) {
			downloads.push({ quality, url: link })
		}
	})

	if (!downloads.length) {
		throw new Error('Tautan video Facebook tidak ditemukan')
	}

	const best = downloads.find((d) => /hd|720|1080/i.test(d.quality)) || downloads[0]
	return {
		title: 'Facebook Video',
		bestUrl: best.url,
		quality: best.quality,
		downloads,
	}
}

function runYtDlp(args: string[], timeoutMs = 180000): Promise<string> {
	return new Promise((resolve, reject) => {
		const bin = process.env.YTDLP_PATH || 'yt-dlp'
		const child = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] })
		let stdout = ''
		let stderr = ''

		const timer = setTimeout(() => {
			try {
				child.kill('SIGKILL')
			} catch {}
			reject(new Error('Proses yt-dlp timeout'))
		}, timeoutMs)

		child.stdout.on('data', (chunk) => {
			stdout += chunk.toString()
		})
		child.stderr.on('data', (chunk) => {
			stderr += chunk.toString()
		})
		child.on('error', (err) => {
			clearTimeout(timer)
			reject(new Error(`yt-dlp tidak tersedia: ${err.message}`))
		})
		child.on('close', (code) => {
			clearTimeout(timer)
			if (code !== 0) {
				return reject(new Error(stderr.trim() || `yt-dlp keluar dengan kode ${code}`))
			}
			resolve(stdout.trim())
		})
	})
}

export async function scrapeYouTubeAudio(url: string) {
	const dir = await mkdtemp(join(tmpdir(), 'zynn-ytmp3-'))
	try {
		const outTemplate = join(dir, '%(id)s.%(ext)s')
		const infoRaw = await runYtDlp([
			'--no-playlist',
			'--no-warnings',
			'--print-json',
			'-x',
			'--audio-format',
			'mp3',
			'--audio-quality',
			'128K',
			'-o',
			outTemplate,
			url,
		])

		const infoLine = infoRaw.split('\n').filter(Boolean).pop() || '{}'
		let info: any = {}
		try {
			info = JSON.parse(infoLine)
		} catch {}

		const files = await readdir(dir)
		const audioFile = files.find((f) => /\.(mp3|m4a|opus|webm)$/i.test(f)) || files[0]
		if (!audioFile) throw new Error('File audio tidak ditemukan setelah unduhan')

		const fullPath = join(dir, audioFile)
		const infoStat = await stat(fullPath)
		const buffer = await readFile(fullPath)

		return {
			title: info.title || 'YouTube Audio',
			uploader: info.uploader || info.channel || 'Unknown',
			duration: info.duration || 0,
			size: infoStat.size,
			fileName: `${(info.title || 'audio').replace(/[\\/:*?"<>|]/g, '_')}.mp3`,
			buffer,
		}
	} finally {
		await rm(dir, { recursive: true, force: true }).catch(() => {})
	}
}

export async function scrapeYouTubeVideo(url: string) {
	const dir = await mkdtemp(join(tmpdir(), 'zynn-ytmp4-'))
	try {
		const outTemplate = join(dir, '%(id)s.%(ext)s')
		const infoRaw = await runYtDlp([
			'--no-playlist',
			'--no-warnings',
			'--print-json',
			'-f',
			'bestvideo[height<=720][ext=mp4]+bestaudio[ext=m4a]/best[height<=720][ext=mp4]/best[ext=mp4]/best',
			'--merge-output-format',
			'mp4',
			'-o',
			outTemplate,
			url,
		])

		const infoLine = infoRaw.split('\n').filter(Boolean).pop() || '{}'
		let info: any = {}
		try {
			info = JSON.parse(infoLine)
		} catch {}

		const files = await readdir(dir)
		const videoFile = files.find((f) => /\.(mp4|mkv|webm)$/i.test(f)) || files[0]
		if (!videoFile) throw new Error('File video tidak ditemukan setelah unduhan')

		const fullPath = join(dir, videoFile)
		const infoStat = await stat(fullPath)
		const buffer = await readFile(fullPath)

		return {
			title: info.title || 'YouTube Video',
			uploader: info.uploader || info.channel || 'Unknown',
			duration: info.duration || 0,
			size: infoStat.size,
			fileName: `${(info.title || 'video').replace(/[\\/:*?"<>|]/g, '_')}.mp4`,
			buffer,
		}
	} finally {
		await rm(dir, { recursive: true, force: true }).catch(() => {})
	}
}
