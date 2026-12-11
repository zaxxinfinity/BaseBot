/*
 Base : ZynnShima
 Type : Plugins ESM
 Bahasa : TypeScript

BASE FREE JANGAN DIJUAL BELIKAN!!
*/

import { scrapeFacebook } from '../../lib/scraper.ts'

const handler = async (m: any, { conn, text, usedPrefix, command }: any) => {
	const url = (text || m.quoted?.text || '').trim()
	if (!url || !/(facebook\.com|fb\.watch|fb\.com)/i.test(url)) {
		return conn.reply(m.chat, `Contoh: ${usedPrefix + command} https://www.facebook.com/watch/?v=xxxxxx`, m)
	}

	await conn.reply(m.chat, global.wait || 'Sedang memproses...', m)

	try {
		const res = await scrapeFacebook(url)
		const caption = `*FACEBOOK DOWNLOADER*\nKualitas : ${res.quality}\nURL      : ${url}`
		await conn.sendMessage(
			m.chat,
			{
				video: { url: res.bestUrl },
				caption,
				mimetype: 'video/mp4',
			},
			{ quoted: m }
		)
	} catch (e: any) {
		await conn.reply(m.chat, `[ERROR] Gagal mengunduh Facebook: ${e?.message || e}`, m)
	}
}

handler.help = ['fb <url>']
handler.tags = ['downloader']
handler.command = /^(fb|fbdl|facebook)$/i
handler.limit = 1

export default handler
