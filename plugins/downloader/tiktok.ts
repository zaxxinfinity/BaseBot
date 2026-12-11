/*
 Base : ZynnShima
 Type : Plugins ESM
 Bahasa : TypeScript

BASE FREE JANGAN DIJUAL BELIKAN!!
*/

import { scrapeTikTok } from '../../lib/scraper.ts'

const handler = async (m: any, { conn, text, usedPrefix, command }: any) => {
	const url = (text || m.quoted?.text || '').trim()
	if (!url || !/(tiktok\.com|vt\.tiktok\.com|douyin\.com)/i.test(url)) {
		return conn.reply(m.chat, `Contoh: ${usedPrefix + command} https://vt.tiktok.com/xxxxxx/`, m)
	}

	await conn.reply(m.chat, global.wait || 'Sedang memproses...', m)

	try {
		const res = await scrapeTikTok(url)
		const caption = [
			'*TIKTOK DOWNLOADER*',
			`Author : ${res.author}${res.username ? ` (@${res.username})` : ''}`,
			`Plays  : ${res.plays}`,
			`Likes  : ${res.likes}`,
			res.title ? `Title  : ${res.title}` : '',
		]
			.filter(Boolean)
			.join('\n')

		if (res.images.length > 0) {
			for (let i = 0; i < res.images.length; i++) {
				await conn.sendMessage(
					m.chat,
					{
						image: { url: res.images[i] },
						caption: i === 0 ? caption : `Slide ${i + 1}/${res.images.length}`,
					},
					{ quoted: m }
				)
			}
		} else if (res.video) {
			await conn.sendMessage(
				m.chat,
				{
					video: { url: res.video },
					caption,
					mimetype: 'video/mp4',
				},
				{ quoted: m }
			)
		} else {
			throw new Error('Media tidak tersedia')
		}
	} catch (e: any) {
		await conn.reply(m.chat, `[ERROR] Gagal mengunduh TikTok: ${e?.message || e}`, m)
	}
}

handler.help = ['tiktok <url>']
handler.tags = ['downloader']
handler.command = /^(tiktok|tt|ttdl|tiktokdl)$/i
handler.limit = 1

export default handler
