/*
 Base : ZynnShima
 Type : Plugins ESM
 Bahasa : TypeScript

BASE FREE JANGAN DIJUAL BELIKAN!!
*/

import { scrapeYouTubeAudio } from '../../lib/scraper.ts'

const handler = async (m: any, { conn, text, usedPrefix, command }: any) => {
	const url = (text || m.quoted?.text || '').trim()
	if (!url || !/(youtube\.com|youtu\.be)/i.test(url)) {
		return conn.reply(m.chat, `Contoh: ${usedPrefix + command} https://youtu.be/xxxxxx`, m)
	}

	await conn.reply(m.chat, global.wait || 'Sedang memproses...', m)

	try {
		const res = await scrapeYouTubeAudio(url)
		const sizeMB = res.size / (1024 * 1024)

		if (sizeMB > 50) {
			await conn.sendMessage(
				m.chat,
				{
					document: res.buffer,
					mimetype: 'audio/mpeg',
					fileName: res.fileName,
					caption: `*YOUTUBE MP3*\nJudul : ${res.title}`,
				},
				{ quoted: m }
			)
		} else {
			await conn.sendMessage(
				m.chat,
				{
					audio: res.buffer,
					mimetype: 'audio/mpeg',
					fileName: res.fileName,
				},
				{ quoted: m }
			)
		}
	} catch (e: any) {
		await conn.reply(m.chat, `[ERROR] Gagal mengunduh YouTube MP3: ${e?.message || e}`, m)
	}
}

handler.help = ['ytmp3 <url>']
handler.tags = ['downloader']
handler.command = /^(ytmp3|yta)$/i
handler.limit = 1

export default handler
