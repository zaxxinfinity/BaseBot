/*
 Base : ZynnShima
 Type : Plugins ESM
 Bahasa : TypeScript

BASE FREE JANGAN DIJUAL BELIKAN!!
*/

import { areJidsSameUser } from 'baileys'
import { smsg } from './lib/simple.ts'
import initDatabase from './lib/database.ts'
import printLog from './lib/print.ts'
import { format } from 'util'
import { fileURLToPath } from 'url'
import path from 'path'
import { unwatchFile, watchFile } from 'fs'
import chalk from 'chalk'

const processedMessages = new Map<string, number>()
const MESSAGE_TTL = 60 * 1000

function isDuplicate(key: string) {
	if (!key) return false
	const now = Date.now()
	if (processedMessages.size > 500) {
		for (const [k, t] of processedMessages) {
			if (now - t > MESSAGE_TTL) processedMessages.delete(k)
		}
	}
	const prev = processedMessages.get(key)
	if (prev && now - prev <= MESSAGE_TTL) return true
	processedMessages.set(key, now)
	return false
}

export async function handler(this: any, chatUpdate: any) {
	if (!chatUpdate) return
	this.pushMessage(chatUpdate.messages).catch(() => {})

	const messages = Array.isArray(chatUpdate.messages) ? chatUpdate.messages : []
	for (const rawMsg of messages) {
		if (!rawMsg) continue
		try {
			await handleSingleMessage.call(this, rawMsg, chatUpdate)
		} catch (e) {
			console.error('[HANDLER ERROR]', e)
		}
	}
}

async function handleSingleMessage(this: any, rawM: any, chatUpdate: any) {
	let m = rawM
	if (!m || !m.message) return

	const conn = this || global.conn
	const rawBotId = conn.user?.id || ''
	const botJid = rawBotId ? conn.decodeJid(rawBotId) : ''

	if (m.key?.id && isDuplicate(`${botJid || 'main'}:${m.key.id}`)) return
	if (m.key?.fromMe === true) return

	if (global.db.data == null) await global.loadDatabase()

	let isROwner = false
	let isOwner = false
	let isPrems = false

	try {
		m = smsg(conn, m) || m
		if (!m) return
		if (m.isBaileys) return

		const remoteJid = m.key?.remoteJid || m.chat || ''
		const isStatus = remoteJid === 'status@broadcast'
		const isBroadcast = isStatus || remoteJid.endsWith('@broadcast')
		const isNewsletter = remoteJid.endsWith('@newsletter')
		const isGroup = remoteJid.endsWith('@g.us') || Boolean(m.isGroup)

		if (isBroadcast || isNewsletter || isStatus) return

		if (typeof m.sender === 'string' && m.sender.endsWith('@lid') && conn.signalRepository?.lidMapping?.getPNForLID) {
			try {
				const resolvedPn = await conn.signalRepository.lidMapping.getPNForLID(m.sender)
				if (resolvedPn && conn.isLid?.set) {
					conn.isLid.set(conn.decodeJid(m.sender), conn.decodeJid(resolvedPn))
				}
			} catch {}
		}

		const sender = m.sender || conn.decodeJid(m.key?.participant || m.key?.remoteJid || '')
		const ownerList = [
			botJid,
			...(global.owner || []).map(([num]: any) => String(num).replace(/[^0-9]/g, '') + '@s.whatsapp.net'),
		]

		isROwner = ownerList.includes(sender)
		isOwner = isROwner || m.fromMe

		m.exp = 0
		m.limit = 0

		initDatabase(m, conn)
		if (typeof m.text !== 'string') m.text = ''

		const user = global.db.data.users[m.sender]
		if (user?.banned && !isOwner) return

		isPrems = isROwner || Boolean(user?.premium || (user?.premiumTime && user.premiumTime > Date.now()))

		const selfJid = conn.user?.jid || botJid
		const botSettings = global.db.data.settings?.[selfJid]
		if (botSettings?.gconly && !isGroup && !isOwner && !isPrems) return
		if (botSettings?.public === false && !isOwner && !m.fromMe) return
	} catch (e) {
		console.error('[HANDLER INIT ERROR]', e)
		return
	}

	if (m.message?.buttonsResponseMessage) {
		m.text = m.message.buttonsResponseMessage.selectedButtonId || m.message.buttonsResponseMessage.selectedDisplayText || m.text
		m.isButton = true
	} else if (m.message?.listResponseMessage) {
		m.text = m.message.listResponseMessage.singleSelectReply?.selectedRowId || m.message.listResponseMessage.title || m.text
		m.isButton = true
	} else if (m.message?.templateButtonReplyMessage) {
		m.text = m.message.templateButtonReplyMessage.selectedId || m.message.templateButtonReplyMessage.selectedDisplayText || m.text
		m.isButton = true
	} else if (m.message?.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson) {
		try {
			const parsed = JSON.parse(m.message.interactiveResponseMessage.nativeFlowResponseMessage.paramsJson)
			const selectedId = parsed.id || parsed.selectedId || parsed.selected_id || parsed.rowId || ''
			if (selectedId) {
				m.text = selectedId
				m.isButton = true
			}
		} catch {}
	}

	m.exp += Math.ceil(Math.random() * 10)

	let usedPrefix = ''
	const userData = global.db.data.users?.[m.sender]
	let groupMetadata: any = {}
	if (m.isGroup) {
		groupMetadata = (conn.chats?.[m.chat] || {}).metadata || (await conn.groupMetadata(m.chat).catch(() => null)) || {}
		if (groupMetadata?.participants && conn.chats?.[m.chat]) {
			conn.chats[m.chat].metadata = groupMetadata
		}
	}
	const participants: any[] = (m.isGroup ? groupMetadata.participants : []) || []

	const normalizeUserJid = (jid: any) => (jid ? (conn.decodeJid ? conn.decodeJid(jid) : String(jid)) : '')
	const getParticipantIds = (p: any) => {
		if (!p) return []
		return [p.id, p.jid, p.lid, p.phoneNumber].filter(Boolean).map(normalizeUserJid)
	}
	const matchUser = (p: any, targets: any[]) => {
		const pIds = getParticipantIds(p)
		const cleanTargets = targets.filter(Boolean).map(normalizeUserJid)
		return pIds.some((pId) => cleanTargets.some((t) => pId === t || areJidsSameUser(pId, t)))
	}

	const groupUser = (m.isGroup ? participants.find((u) => matchUser(u, [m.sender, m.key?.participant])) : {}) || {}
	const bot = (m.isGroup ? participants.find((u) => matchUser(u, [conn.user?.jid, conn.user?.id, conn.user?.lid])) : {}) || {}
	const isRAdmin = groupUser?.admin === 'superadmin'
	const isAdmin = isRAdmin || groupUser?.admin === 'admin'
	const isBotAdmin = bot?.admin === 'admin' || bot?.admin === 'superadmin'

	const ___dirname = path.join(path.dirname(fileURLToPath(import.meta.url)), './plugins')
	const str2Regex = (str: string) => str.replace(/[|\\{}()[\]^$+*?.]/g, '\\$&')
	const execPrefix = (re: RegExp, input: string) => {
		if (re.global || re.sticky) re.lastIndex = 0
		return re.exec(input)
	}
	const computePrefixMatch = (_prefix: any): [RegExpExecArray | null, RegExp | null] => {
		if (_prefix instanceof RegExp) return [execPrefix(_prefix, m.text), _prefix]
		if (Array.isArray(_prefix)) {
			for (const p of _prefix) {
				const re = p instanceof RegExp ? p : new RegExp(str2Regex(String(p)))
				const res = execPrefix(re, m.text)
				if (res) return [res, re]
			}
			return [null, null]
		}
		if (typeof _prefix === 'string') {
			const re = new RegExp(str2Regex(_prefix))
			return [execPrefix(re, m.text), re]
		}
		return [null, null]
	}

	const basePrefix = conn.prefix || global.prefix
	const defaultPrefixMatch = computePrefixMatch(basePrefix)

	for (const name in global.plugins) {
		const plugin = global.plugins[name]
		if (!plugin || plugin.disabled) continue

		const __filename = path.join(___dirname, name)

		if (typeof plugin.all === 'function') {
			try {
				await plugin.all.call(conn, m, {
					conn,
					chatUpdate,
					__dirname: ___dirname,
					__filename,
				})
			} catch (e) {
				console.error(`[PLUGIN ALL ERROR] ${name}:`, e)
			}
		}

		const match = plugin.customPrefix ? computePrefixMatch(plugin.customPrefix) : defaultPrefixMatch

		if (typeof plugin.before === 'function') {
			try {
				const stop = await plugin.before.call(conn, m, {
					match,
					conn,
					participants,
					groupMetadata,
					user: groupUser,
					bot,
					isROwner,
					isOwner,
					isRAdmin,
					isAdmin,
					isBotAdmin,
					isPrems,
					chatUpdate,
					__dirname: ___dirname,
					__filename,
				})
				if (stop) continue
			} catch (e) {
				console.error(`[PLUGIN BEFORE ERROR] ${name}:`, e)
			}
		}

		if (typeof plugin !== 'function') continue
		if (!m.text) continue

		if ((usedPrefix = (match?.[0]?.[0] || ''))) {
			const noPrefix = m.text.replace(usedPrefix, '')
			const trimmedNoPrefix = noPrefix.trim()
			const firstSpaceIdx = trimmedNoPrefix.search(/\s/)
			const command = (firstSpaceIdx === -1 ? trimmedNoPrefix : trimmedNoPrefix.slice(0, firstSpaceIdx)).toLowerCase()
			const rest = firstSpaceIdx === -1 ? '' : trimmedNoPrefix.slice(firstSpaceIdx + 1)
			const args = rest ? rest.trim().split(/\s+/).filter(Boolean) : []
			const _args = firstSpaceIdx === -1 ? [] : rest.split(' ')
			const text = rest.trim()
			const fail = plugin.fail || global.dfail

			const isAccept =
				plugin.command instanceof RegExp
					? ((plugin.command.global || plugin.command.sticky ? (plugin.command.lastIndex = 0) : 0), plugin.command.test(command))
					: Array.isArray(plugin.command)
						? plugin.command.some((cmd: any) =>
								cmd instanceof RegExp
									? ((cmd.global || cmd.sticky ? (cmd.lastIndex = 0) : 0), cmd.test(command))
									: String(cmd).toLowerCase() === command
							)
						: typeof plugin.command === 'string'
							? plugin.command.toLowerCase() === command
							: false

			if (!isAccept) continue

			m.plugin = name

			if (!isOwner && global.db.data.chats[m.chat]?.isBanned) return
			if (plugin.rowner && !isROwner) {
				fail('rowner', m, conn)
				continue
			}
			if (plugin.owner && !isOwner) {
				fail('owner', m, conn)
				continue
			}
			if (plugin.premium && !isPrems) {
				fail('premium', m, conn)
				continue
			}
			if (plugin.group && !m.isGroup) {
				fail('group', m, conn)
				continue
			}
			if (plugin.botAdmin && !isBotAdmin) {
				fail('botAdmin', m, conn)
				continue
			}
			if (plugin.admin && !isAdmin) {
				fail('admin', m, conn)
				continue
			}
			if (plugin.private && m.isGroup) {
				fail('private', m, conn)
				continue
			}
			if (plugin.register === true && userData && !userData.registered) {
				fail('unreg', m, conn)
				continue
			}

			m.isCommand = true
			const xp = 'exp' in plugin ? parseInt(plugin.exp) : 17
			m.exp += xp

			if (!isPrems && plugin.limit && (global.db.data.users[m.sender]?.limit ?? 0) < Number(plugin.limit)) {
				conn.reply(m.chat, 'Limit kamu sudah habis.', m)
				continue
			}

			const extra = {
				match,
				usedPrefix,
				noPrefix,
				_args,
				args,
				command,
				text,
				conn,
				participants,
				groupMetadata,
				user: groupUser,
				bot,
				isROwner,
				isOwner,
				isRAdmin,
				isAdmin,
				isBotAdmin,
				isPrems,
				chatUpdate,
				__dirname: ___dirname,
				__filename,
			}

			try {
				await plugin.call(conn, m, extra)
				if (!isPrems) m.limit = m.limit || plugin.limit || 0
			} catch (e) {
				m.error = e
				console.error(e)
				await m.reply(format(e))
			} finally {
				if (typeof plugin.after === 'function') {
					try {
						await plugin.after.call(conn, m, extra)
					} catch (e) {
						console.error(`[PLUGIN AFTER ERROR] ${name}:`, e)
					}
				}
			}
			break
		}
	}

	if (m) {
		const userStats = m.sender ? global.db.data.users[m.sender] : null
		if (userStats) {
			userStats.exp = (userStats.exp || 0) + Number(m.exp || 0)
			const limitCost = typeof m.limit === 'number' ? m.limit : pluginLimitNumber(m.limit)
			userStats.limit = Math.max(0, (userStats.limit || 0) - limitCost)
		}
		if (m.plugin) {
			const now = Date.now()
			const stats = global.db.data.stats
			stats[m.plugin] = {
				total: 0,
				success: 0,
				last: 0,
				lastSuccess: 0,
				...stats[m.plugin],
			}
			stats[m.plugin].total++
			stats[m.plugin].last = now
			if (!m.error) {
				stats[m.plugin].success++
				stats[m.plugin].lastSuccess = now
			}
		}
	}

	void global.db.write()
	void printLog(m, conn).catch(() => {})

	const selfJid = conn.user?.jid || botJid
	if (selfJid && global.db.data.settings?.[selfJid]?.autoread) {
		await conn.readMessages([m.key]).catch(() => {})
	}
}

function pluginLimitNumber(val: any): number {
	if (typeof val === 'number') return val
	if (val === true) return 1
	return 0
}

export async function participantsUpdate(this: any, { id, participants, action }: any) {
	if (this.isInit) return
	if (global.db.data == null) await global.loadDatabase()

	const chat = global.db.data.chats[id]
	if (!chat) return

	try {
		if (action === 'add' && chat.welcome) {
			for (const u of participants) {
				const userJid = typeof u === 'string' ? u : u?.phoneNumber || u?.id || u?.jid || ''
				if (!userJid) continue
				const text = (chat.sWelcome || 'Selamat datang @user').replace('@user', '@' + userJid.split('@')[0])
				await this.sendMessage(id, { text, mentions: [userJid] })
			}
		} else if (action === 'remove' && chat.welcome) {
			for (const u of participants) {
				const userJid = typeof u === 'string' ? u : u?.phoneNumber || u?.id || u?.jid || ''
				if (!userJid) continue
				const text = (chat.sBye || 'Sampai jumpa @user').replace('@user', '@' + userJid.split('@')[0])
				await this.sendMessage(id, { text, mentions: [userJid] })
			}
		} else if ((action === 'promote' || action === 'demote') && chat.detect) {
			for (const u of participants) {
				const userJid = typeof u === 'string' ? u : u?.phoneNumber || u?.id || u?.jid || ''
				if (!userJid) continue
				const text =
					action === 'promote'
						? `@${userJid.split('@')[0]} sekarang menjadi admin grup.`
						: `@${userJid.split('@')[0]} tidak lagi menjadi admin grup.`
				await this.sendMessage(id, { text, mentions: [userJid] })
			}
		}
	} catch (e) {
		console.error('[PARTICIPANTS UPDATE ERROR]', e)
	}
}

export async function groupsUpdate(this: any, updates: any) {
	try {
		for (const groupUpdate of updates) {
			const id = groupUpdate.id
			if (!id) continue
			const chat = global.db.data.chats[id]
			if (!chat?.detect) continue
			let text = ''
			if (groupUpdate.desc) text = `Deskripsi grup diubah menjadi:\n${groupUpdate.desc}`
			if (groupUpdate.subject) text = `Nama grup diubah menjadi:\n${groupUpdate.subject}`
			if (groupUpdate.icon) text = 'Foto profil grup telah diperbarui.'
			if (groupUpdate.revoke) text = `Tautan undangan grup telah diperbarui:\n${groupUpdate.revoke}`
			if (!text) continue
			await this.sendMessage(id, { text, mentions: this.parseMention(text) })
		}
	} catch (e) {
		console.error('[GROUPS UPDATE ERROR]', e)
	}
}

export async function deleteUpdate(this: any, message: any) {
	try {
		const { fromMe, id, participant } = message
		if (fromMe) return
		const msg = this.serializeM(this.loadMessage(id))
		if (!msg) return
		const chat = global.db?.data?.chats?.[msg.chat]
		if (!chat?.delete) return
		const senderTag = participant ? String(participant).split('@')[0] : 'member'
		await this.reply(msg.chat, `Terdeteksi @${senderTag} menghapus pesan.`, msg, {
			mentions: participant ? [participant] : [],
		})
		await this.copyNForward(msg.chat, msg).catch(() => {})
	} catch (e) {
		console.error('[DELETE UPDATE ERROR]', e)
	}
}

global.dfail = (type: string, m: any, conn: any) => {
	const messages: Record<string, string> = {
		rowner: 'Perintah ini hanya untuk Developer bot.',
		owner: 'Perintah ini hanya untuk Owner bot.',
		premium: 'Perintah ini hanya untuk pengguna Premium.',
		group: 'Perintah ini hanya bisa digunakan di dalam grup.',
		private: 'Perintah ini hanya bisa digunakan di chat pribadi.',
		admin: 'Perintah ini hanya untuk Admin grup.',
		botAdmin: 'Bot harus menjadi Admin grup terlebih dahulu.',
		unreg: 'Kamu belum terdaftar.',
		restrict: 'Fitur ini belum diaktifkan.',
	}
	const msg = messages[type]
	if (msg) return conn.reply(m.chat, msg, m)
}

const file = fileURLToPath(import.meta.url)
watchFile(file, async () => {
	unwatchFile(file)
	console.log(chalk.redBright("Update 'handler.ts'"))
	if (global.reloadHandler) await global.reloadHandler()
})
