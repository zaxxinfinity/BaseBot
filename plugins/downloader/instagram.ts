/*
 Base : ZynnShima
 Type : Plugins ESM
 Bahasa : TypeScript

BASE FREE JANGAN DIJUAL BELIKAN!!
*/

import { scrapeInstagram } from '../../lib/scraper.ts'

const handler = async (m: any, { conn, text, usedPrefix, command }: any) => {
	const url = (text || m.quoted?.text || '').trim()
	if (!url || !/(instagram\.com|instagr\.am)/i.test(url)) {
		return conn.reply(m.chat, `Contoh: ${usedPrefix + command} https://www.instagram.com/reel/xxxxxx/`, m)
	}

	await conn.reply(m.chat, global.wait || 'Sedang memproses...', m)

	try {
		const mediaList = await scrapeInstagram(url)
		for (let i = 0; i < mediaList.length; i++) {
			const item = mediaList[i]
			const caption = `*INSTAGRAM DOWNLOADER*\nTipe   : ${item.type === 'video' ? 'Video' : 'Foto'}\nBagian : ${i + 1}/${mediaList.length}`
			await conn.sendMessage(
				m.chat,
				{
					[item.type]: { url: item.url },
					caption,
				},
				{ quoted: m }
			)
		}
	} catch (e: any) {
		await conn.reply(m.chat, `[ERROR] Gagal mengunduh Instagram: ${e?.message || e}`, m)
	}
}

handler.help = ['ig <url>']
handler.tags = ['downloader']
handler.command = /^(ig|igdl|instagram)$/i
handler.limit = 1

export default handler
