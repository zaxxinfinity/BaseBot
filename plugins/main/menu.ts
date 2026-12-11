/*
 Base : ZynnShima
 Type : Plugins ESM
 Bahasa : TypeScript

BASE FREE JANGAN DIJUAL BELIKAN!!
*/

import moment from 'moment-timezone'

const handler = async (m: any, { conn, usedPrefix, args }: any) => {
	const prefix = usedPrefix || '.'
	const pushName = m.pushName || (conn.getName ? conn.getName(m.sender) : 'User')
	const tagArg = (args?.[0] || '').toLowerCase()

	const tagMap: Record<string, string[]> = {}
	const loadedPlugins = Object.values(global.plugins || {}).filter((p: any) => p && !p.disabled)

	for (const p of loadedPlugins) {
		const tags = Array.isArray((p as any).tags) ? (p as any).tags : []
		const helpList = Array.isArray((p as any).help) ? (p as any).help : [(p as any).help]
		for (const tag of tags) {
			if (!tagMap[tag]) tagMap[tag] = []
			for (const h of helpList) {
				if (!h) continue
				const flags = [
					(p as any).limit ? '[L]' : '',
					(p as any).premium ? '[P]' : '',
					(p as any).owner ? '[O]' : '',
				]
					.filter(Boolean)
					.join('')
				tagMap[tag].push(`${prefix}${h}${flags ? ' ' + flags : ''}`)
			}
		}
	}

	const tagList = Object.keys(tagMap).sort()
	const totalFeatures = Object.values(tagMap).reduce((sum, arr) => sum + arr.length, 0)
	const now = moment().tz('Asia/Jakarta')
	const uptime = (process.uptime() * 1000 as any).toTimeString?.() || `${Math.floor(process.uptime())}s`

	const lines: string[] = [
		`*${global.namebot || 'ZynnShima Bot'}*`,
		`Base : ZynnShima (TypeScript ESM)`,
		`--------------------------------`,
		`User     : ${pushName}`,
		`Tanggal  : ${now.format('DD/MM/YYYY')}`,
		`Waktu    : ${now.format('HH:mm')} WIB`,
		`Uptime   : ${uptime}`,
		`Prefix   : [ ${prefix} ]`,
		`Total    : ${totalFeatures} Command`,
		`--------------------------------`,
	]

	if (tagArg && tagArg !== 'all') {
		if (tagMap[tagArg]?.length) {
			lines.push('', `*MENU ${tagArg.toUpperCase()}*`)
			for (const cmd of tagMap[tagArg]) {
				lines.push(`- ${cmd}`)
			}
		} else {
			lines.push('', `Kategori "${tagArg}" tidak ditemukan.`)
		}
	} else {
		for (const tag of tagList) {
			const cmds = tagMap[tag] || []
			if (!cmds.length) continue
			lines.push('', `*${tag.toUpperCase()}*`)
			for (const cmd of cmds) {
				lines.push(`- ${cmd}`)
			}
		}
	}

	lines.push(
		'',
		`--------------------------------`,
		`Keterangan: [L] Limit | [P] Premium | [O] Owner`,
		`Credit: ZynnShima`
	)

	const caption = lines.join('\n')
	const thumbUrl = global.thumbnail || 'https://raw.githubusercontent.com/zaxxinfinity/tourl/main/1796950644096.jpg'

	try {
		await conn.sendMessage(
			m.chat,
			{
				image: { url: thumbUrl },
				caption,
			},
			{ quoted: m }
		)
	} catch {
		await conn.reply(m.chat, caption, m)
	}
}

handler.help = ['menu', 'menu <kategori>']
handler.tags = ['main']
handler.command = /^(menu|help)$/i

export default handler
