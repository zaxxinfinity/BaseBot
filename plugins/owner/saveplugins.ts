/*
 Base : ZynnShima
 Type : Plugins ESM
 Bahasa : TypeScript

BASE FREE JANGAN DIJUAL BELIKAN!!
*/

import fs from 'fs'
import path from 'path'
import ts from 'typescript'

const handler = async (m: any, { text, usedPrefix, command }: any) => {
	if (!text) {
		return m.reply(`Contoh: ${usedPrefix + command} owner/tes.ts (balas teks/kode atau file)`)
	}

	let fileContent: string | null = null
	let sourceName = ''

	if (m.quoted) {
		const q = m.quoted
		const mime = (q.msg || q).mimetype || q.mime || ''
		const fileName = (q.msg || q).fileName || q.fileName || ''

		if (q.text) {
			fileContent = q.text
		} else if (
			mime &&
			(mime.includes('text') || mime.includes('javascript') || mime.includes('typescript') || mime.includes('json') || mime.includes('plain'))
		) {
			try {
				const buffer = await q.download()
				if (buffer) {
					fileContent = buffer.toString('utf-8')
					sourceName = fileName
				}
			} catch (e: any) {
				console.error('[SAFEPLUGINS DOWNLOAD ERROR]', e?.message || e)
			}
		} else if (fileName && /\.(ts|js|txt|json)$/i.test(fileName)) {
			try {
				const buffer = await q.download()
				if (buffer) {
					fileContent = buffer.toString('utf-8')
					sourceName = fileName
				}
			} catch (e: any) {
				console.error('[SAFEPLUGINS DOWNLOAD ERROR]', e?.message || e)
			}
		}
	}

	if (!fileContent) {
		return m.reply('Balas pesan berisi kode atau file dokumen (.ts/.js/.txt) yang ingin disimpan.')
	}

	let targetRel = text.trim().replace(/\\/g, '/')
	if (!targetRel.startsWith('plugins/')) {
		targetRel = targetRel.replace(/^\/+/, '')
		targetRel = `plugins/${targetRel}`
	}
	if (!path.extname(targetRel)) {
		targetRel += '.ts'
	}

	const pluginsRoot = path.resolve(process.cwd(), 'plugins')
	const filePath = path.resolve(process.cwd(), targetRel)
	if (!filePath.startsWith(pluginsRoot + path.sep)) {
		return m.reply('Lokasi file harus berada di dalam folder plugins.')
	}

	if (filePath.endsWith('.ts')) {
		const check = ts.transpileModule(fileContent, {
			fileName: path.basename(filePath),
			reportDiagnostics: true,
			compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
		})
		if (check.diagnostics && check.diagnostics.length > 0) {
			const msg = ts.flattenDiagnosticMessageText(check.diagnostics[0].messageText, '\n')
			return m.reply(`Gagal menyimpan, terdapat syntax error:\n${msg}`)
		}
	}

	try {
		const dir = path.dirname(filePath)
		if (!fs.existsSync(dir)) {
			fs.mkdirSync(dir, { recursive: true })
		}
		fs.writeFileSync(filePath, fileContent, 'utf-8')

		const relFromPlugins = path.relative(pluginsRoot, filePath).split(path.sep).join('/')
		if (typeof global.reload === 'function') {
			await global.reload(null, relFromPlugins)
		}

		return m.reply(
			[
				'[OK] Plugin berhasil disimpan!',
				`Path   : ${targetRel}`,
				`Ukuran : ${Buffer.byteLength(fileContent, 'utf8')} bytes`,
				sourceName ? `Sumber : ${sourceName}` : '',
			]
				.filter(Boolean)
				.join('\n')
		)
	} catch (e: any) {
		return m.reply(`[ERROR] Gagal menyimpan plugin: ${e?.message || e}`)
	}
}

handler.help = ['safeplugins <path>', 'saveplugins <path>', 'sf <path>']
handler.tags = ['owner']
handler.command = /^(sf|sp|saveplugin|saveplugins|safeplugin|safeplugins)$/i
handler.owner = true

export default handler
