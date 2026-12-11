/*
 Base : ZynnShima
 Type : Plugins ESM
 Bahasa : TypeScript

BASE FREE JANGAN DIJUAL BELIKAN!!
*/

import { WAMessageStubType } from 'baileys'
import PhoneNumber from 'awesome-phonenumber'
import chalk from 'chalk'

export default async function printLog(m: any, conn: any = { user: {} }) {
	const name = conn.getName ? conn.getName(m.sender) : m.pushName || ''
	const senderNum = String(m.sender || '').split('@')[0]
	const senderFormatted = senderNum ? PhoneNumber('+' + senderNum).getNumber('international') || senderNum : 'Unknown'
	const senderLabel = senderFormatted + (name ? ' ~ ' + name : '')
	const chatName = conn.getName ? conn.getName(m.chat) : ''
	const botNum = String(conn.user?.jid || conn.user?.id || '').split('@')[0].split(':')[0]
	const me = botNum ? PhoneNumber('+' + botNum).getNumber('international') || botNum : 'Bot'

	const filesize =
		(m.msg
			? m.msg.vcard
				? m.msg.vcard.length
				: m.msg.fileLength
					? m.msg.fileLength.low || m.msg.fileLength
					: m.text
						? m.text.length
						: 0
			: m.text
				? m.text.length
				: 0) || 0

	const user = global.db?.data?.users?.[m.sender]
	const timestamp = (m.messageTimestamp ? new Date(1000 * (m.messageTimestamp.low || m.messageTimestamp)) : new Date()).toLocaleString('id-ID', {
		timeZone: 'Asia/Jakarta',
	})

	console.log(
		[
			'',
			`[BOT]  ${chalk.redBright(me + (conn.user?.name ? ' ~ ' + conn.user.name : ''))}`,
			`[TIME] ${chalk.yellow(timestamp)}`,
			`[TYPE] ${chalk.green(m.messageStubType ? WAMessageStubType[m.messageStubType] : m.mtype || 'unknown')}`,
			`[SIZE] ${chalk.magenta(String(filesize) + ' B')}`,
			`[FROM] ${chalk.cyan(senderLabel)}`,
			`[USER] ${chalk.yellow(`${m.exp || 0} | ${user ? `${user.exp}|${user.limit}` : '0|0'}`)}`,
			`[CHAT] ${chalk.green(m.chat + (chatName ? ' ~ ' + chatName : ''))}`,
		].join('\n')
	)

	if (typeof m.text === 'string' && m.text.trim()) {
		console.log(m.error != null ? chalk.red(m.text) : m.isCommand ? chalk.yellow(m.text) : m.text)
	}
}
