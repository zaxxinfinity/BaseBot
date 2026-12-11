/*
 Base : ZynnShima
 Type : Plugins ESM
 Bahasa : TypeScript

BASE FREE JANGAN DIJUAL BELIKAN!!
*/

import util from 'util'
import { exec } from 'child_process'

const handler = async (m: any, { conn, command, text, usedPrefix }: any) => {
	const baseCommand = String(command || '').toLowerCase()
	let codeBody = text

	if (baseCommand === '>' || baseCommand === '=>' || baseCommand === '$') {
		codeBody = m.text.slice(usedPrefix.length + baseCommand.length).trim()
	}

	switch (baseCommand) {
		case 'ambilq':
		case 'q': {
			if (!m.quoted) {
				return conn.reply(m.chat, `Contoh: ${usedPrefix}q (balas pesan yang ingin diperiksa)`, m)
			}
			const output = util.inspect(m.quoted, { depth: 4 })
			return conn.reply(m.chat, output, m)
		}

		case 'eval':
		case 'execute': {
			if (!codeBody) {
				return conn.reply(m.chat, `Contoh: ${usedPrefix}${baseCommand} return 1 + 1`, m)
			}
			try {
				const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor
				const fn = new AsyncFunction('conn', 'm', 'text', 'util', 'usedPrefix', codeBody)
				const result = await fn(conn, m, text, util, usedPrefix)
				const output = typeof result === 'string' ? result : util.inspect(result)
				await conn.reply(m.chat, output, m)
			} catch (err) {
				await conn.reply(m.chat, util.format(err), m)
			}
			break
		}

		case '=>':
		case '>': {
			if (!codeBody) {
				return conn.reply(m.chat, `Contoh: ${usedPrefix}> 1 + 1`, m)
			}
			try {
				const evalCode = baseCommand === '=>' ? `return (${codeBody})` : codeBody
				const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor
				const fn = new AsyncFunction('conn', 'm', 'text', 'util', 'usedPrefix', evalCode)
				let result = await fn(conn, m, text, util, usedPrefix)
				if (typeof result !== 'string') result = util.inspect(result)
				await conn.reply(m.chat, result, m)
			} catch (err) {
				await conn.reply(m.chat, util.format(err), m)
			}
			break
		}

		case 'exec':
		case '$': {
			if (!codeBody) {
				return conn.reply(m.chat, `Contoh: ${usedPrefix}$ ls -la`, m)
			}
			exec(codeBody, (err, stdout, stderr) => {
				if (err) return conn.reply(m.chat, err.toString(), m)
				if (stdout) return conn.reply(m.chat, util.format(stdout), m)
				if (stderr) return conn.reply(m.chat, util.format(stderr), m)
				return conn.reply(m.chat, 'Done (No output)', m)
			})
			break
		}
	}
}

handler.help = ['> <kode>', '=> <ekspresi>', '$ <shell>', 'eval <kode>', 'execute <kode>', 'exec <shell>', 'q']
handler.tags = ['owner']
handler.command = /^(ambilq|q|eval|execute|exec|=>|>|\$)$/i
handler.owner = true

export default handler
