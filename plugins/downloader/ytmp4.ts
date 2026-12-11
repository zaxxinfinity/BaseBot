/*
 Base : ZynnShima
 Type : Plugins ESM
 Bahasa : TypeScript

BASE FREE JANGAN DIJUAL BELIKAN!!
*/

import { scrapeYouTubeVideo } from '../../lib/scraper.ts'

const handler = async (m: any, { conn, text, usedPrefix, command }: any) => {
	const url = (text || m.quoted?.text || '').trim()
	if (!url || !/(youtube\.com|youtu\.be)/i.test(url)) {
		return conn.reply(m.chat, `Contoh: ${usedPrefix + command} https://youtu.be/xxxxxx`, m)
	}

	await conn.reply(m.chat, global.wait || 'Sedang memproses...', m)

	try {
		const res = await scrapeYouTubeVideo(url)
		const sizeMB = res.size / (1024 * 1024)
		const caption = `*YOUTUBE MP4*\nJudul    : ${res.title}\nChannel  : ${res.uploader}`

		if (sizeMB > 50) {
			await conn.sendMessage(
				m.chat,
				{
					document: res.buffer,
					mimetype: 'video/mp4',
					fileName: res.fileName,
					caption,
				},
				{ quoted: m }
			)
		} else {
			await conn.sendMessage(
				m.chat,
				{
					video: res.buffer,
					mimetype: 'video/mp4',
					fileName: res.fileName,
					caption,
				},
				{ quoted: m }
			)
		}
	} catch (e: any) {
		await conn.reply(m.chat, `[ERROR] Gagal mengunduh YouTube MP4: ${e?.message || e}`, m)
	}
}

handler.help = ['ytmp4 <url>']
handler.tags = ['downloader']
handler.command = /^(ytmp4|ytv)$/i
handler.limit = 1

export default handler
