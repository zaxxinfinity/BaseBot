/*
 Base : ZynnShima
 Type : Plugins ESM
 Bahasa : TypeScript

BASE FREE JANGAN DIJUAL BELIKAN!!
*/

import fs from 'fs/promises'
import path from 'path'

const handler = async (m: any, { text, usedPrefix, command }: any) => {
	if (!text) {
		return m.reply(`Contoh: ${usedPrefix + command} downloader/tiktok`)
	}

	const inputName = text.trim().replace(/^plugins\//i, '').replace(/\.(js|ts)$/i, '')
	const pluginsRoot = path.resolve(process.cwd(), 'plugins')

	const matchedKey = Object.keys(global.plugins || {}).find((k) => {
		const noExt = k.replace(/\.(js|ts)$/i, '')
		return noExt === inputName || path.basename(noExt) === inputName
	})

	const filePath = matchedKey
		? path.resolve(pluginsRoot, matchedKey)
		: path.resolve(pluginsRoot, `${inputName}.ts`)

	if (!filePath.startsWith(pluginsRoot + path.sep)) {
		return m.reply('Path tidak valid, harus berada di dalam folder plugins.')
	}

	try {
		await fs.access(filePath)
		await fs.unlink(filePath)

		const relKey = path.relative(pluginsRoot, filePath).split(path.sep).join('/')
		if (global.plugins && relKey in global.plugins) {
			delete global.plugins[relKey]
		}

		return m.reply(`[OK] Plugin berhasil dihapus.\nPath: plugins/${relKey}`)
	} catch (e: any) {
		if (e?.code === 'ENOENT') {
			return m.reply(`[WARN] File plugin tidak ditemukan:\n${filePath}`)
		}
		return m.reply(`[ERROR] Gagal menghapus plugin:\n${e?.message || e}`)
	}
}

handler.help = ['removeplugins <nama>', 'delplugins <nama>', 'df <nama>']
handler.tags = ['owner']
handler.command = /^(df|dp|delplugin|delplugins|removeplugin|removeplugins)$/i
handler.owner = true

export default handler
