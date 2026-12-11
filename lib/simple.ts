/*
 Base : ZynnShima
 Type : Plugins ESM
 Bahasa : TypeScript

BASE FREE JANGAN DIJUAL BELIKAN!!
*/

import path from 'path'
import fs from 'fs'
import util from 'util'
import { fileTypeFromBuffer } from 'file-type'
import NodeCache from 'node-cache'
import fetch from 'node-fetch'
import PhoneNumber from 'awesome-phonenumber'
import MakeWASocket, {
	proto,
	downloadContentFromMessage,
	jidDecode,
	areJidsSameUser,
	generateForwardMessageContent,
	generateWAMessageFromContent,
	extractMessageContent,
	prepareWAMessageMedia,
} from 'baileys'
import store from './store.ts'

const bizNode = {
	tag: 'biz',
	attrs: {},
	content: [
		{
			tag: 'interactive',
			attrs: { type: 'native_flow', v: '1' },
			content: [{ tag: 'native_flow', attrs: { v: '9', name: 'mixed' } }],
		},
	],
}

function nullish(args: any) {
	return !(args !== null && args !== undefined)
}

function isNumber(this: any) {
	const int = parseInt(this)
	return typeof int === 'number' && !isNaN(int)
}

function getRandom(this: any) {
	if (Array.isArray(this) || this instanceof String) return this[Math.floor(Math.random() * this.length)]
	if (typeof this === 'number' || this instanceof Number) {
		const n = Number(this)
		return Number.isFinite(n) && n > 0 ? Math.floor(Math.random() * n) : 0
	}
	return Math.floor(Math.random() * (this?.length || 0))
}

const getContentType = (content: any) => {
	if (!content) return undefined
	const keys = Object.keys(content)
	return keys.find(
		(k) => (k === 'conversation' || k.endsWith('Message') || k.includes('V2') || k.includes('V3')) && k !== 'senderKeyDistributionMessage'
	)
}

function parseMessage(content: any) {
	content = extractMessageContent(content)
	if (content && content.viewOnceMessageV2Extension) {
		content = content.viewOnceMessageV2Extension.message
	}
	if (content && content.protocolMessage && content.protocolMessage.type == 14) {
		const type = getContentType(content.protocolMessage)
		if (type) content = content.protocolMessage[type]
	}
	if (content && content.message) {
		const type = getContentType(content.message)
		if (type) content = content.message[type]
	}

	if (content && content.interactiveResponseMessage) {
		const ir = content.interactiveResponseMessage
		const nf = ir.nativeFlowResponseMessage
		if (nf?.paramsJson) {
			try {
				const parsed = JSON.parse(nf.paramsJson)
				const buttonId = parsed.id || parsed.selectedId || parsed.selected_id || parsed.rowId || ''
				if (buttonId) return { conversation: buttonId }
			} catch {}
		}
		const bodyText = ir.body?.text || ''
		if (bodyText) return { conversation: bodyText }
	}

	if (content && content.listResponseMessage) {
		const lr = content.listResponseMessage
		const selectedId = lr.singleSelectReply?.selectedRowId || lr.singleSelectReply?.selectedRowID || ''
		if (selectedId) return { conversation: selectedId }
	}

	if (content && content.buttonsResponseMessage) {
		const br = content.buttonsResponseMessage
		const selectedId = br.selectedButtonId || ''
		if (selectedId) return { conversation: selectedId }
	}

	if (content && content.templateButtonReplyMessage) {
		const tr = content.templateButtonReplyMessage
		const selectedId = tr.selectedId || ''
		if (selectedId) return { conversation: selectedId }
	}

	return content
}

export class Button {
	private conn: any
	private _title = ''
	private _subtitle = ''
	private _body = ''
	private _footer = ''
	private _media: any = null
	private _buttons: any[] = []

	constructor(conn: any) {
		this.conn = conn
	}

	setTitle(title: string) {
		this._title = title
		return this
	}
	setSubtitle(subtitle: string) {
		this._subtitle = subtitle
		return this
	}
	setBody(body: string) {
		this._body = body
		return this
	}
	setFooter(footer: string) {
		this._footer = footer
		return this
	}
	setMedia(media: any) {
		this._media = media
		return this
	}
	addReply(text: string, id: string) {
		this._buttons.push({
			name: 'quick_reply',
			buttonParamsJson: JSON.stringify({ display_text: text, id }),
		})
		return this
	}
	addUrl(text: string, url: string) {
		this._buttons.push({
			name: 'cta_url',
			buttonParamsJson: JSON.stringify({ display_text: text, url, merchant_url: url }),
		})
		return this
	}
	addCopy(text: string, code: string) {
		this._buttons.push({
			name: 'cta_copy',
			buttonParamsJson: JSON.stringify({ display_text: text, copy_code: code }),
		})
		return this
	}
	addCall(text: string, phone: string) {
		this._buttons.push({
			name: 'cta_call',
			buttonParamsJson: JSON.stringify({ display_text: text, phone_number: phone }),
		})
		return this
	}
	addList(title: string, sections: any[]) {
		this._buttons.push({
			name: 'single_select',
			buttonParamsJson: JSON.stringify({ title, sections }),
		})
		return this
	}

	async send(jid: string, opts: any = {}) {
		const header: any = {
			title: this._title,
			subtitle: this._subtitle,
			hasMediaAttachment: false,
			...(this._media || {}),
		}
		if (this._media?.imageMessage || this._media?.videoMessage || this._media?.documentMessage) {
			header.hasMediaAttachment = true
		}

		const msg = generateWAMessageFromContent(
			jid,
			{
				viewOnceMessage: {
					message: {
						interactiveMessage: proto.Message.InteractiveMessage.create({
							header,
							body: { text: this._body },
							footer: { text: this._footer },
							nativeFlowMessage: {
								buttons: this._buttons,
								messageParamsJson: JSON.stringify({}),
							},
						}),
					},
				},
			},
			{ userJid: this.conn?.user?.id, quoted: opts.quoted }
		)

		return this.conn.relayMessage(jid, msg.message, {
			messageId: msg.key.id,
			additionalNodes: [bizNode, ...(opts.additionalNodes || [])],
		})
	}
}

export function makeWASocket(connectionOptions: any, options: any = {}) {
	const conn: any = MakeWASocket(connectionOptions)
	conn.isLid = new NodeCache({ stdTTL: 60 * 60 })

	if (options.chats) conn.chats = options.chats

	const uploadMedia = async (content: any) =>
		prepareWAMessageMedia(content, { upload: conn.waUploadToServer })

	const buildHeader = async (content: any = {}) => {
		if (content.image) {
			const media = await uploadMedia({ image: content.image })
			return { hasMediaAttachment: true, imageMessage: media.imageMessage }
		}
		if (content.video) {
			const media = await uploadMedia({ video: content.video })
			return { hasMediaAttachment: true, videoMessage: media.videoMessage }
		}
		if (content.document) {
			const media = await uploadMedia({
				document: content.document,
				mimetype: content.mimetype || 'application/octet-stream',
				fileName: content.fileName || content.filename || 'file',
			})
			return { hasMediaAttachment: true, documentMessage: media.documentMessage }
		}
		return { hasMediaAttachment: false }
	}

	const convertButtons = (buttons: any[] = []) =>
		buttons.map((btn, i) => {
			if (btn.name && btn.buttonParamsJson) return btn
			const text = btn.displayText || btn.text || ''
			if (btn.url) {
				return {
					name: 'cta_url',
					buttonParamsJson: JSON.stringify({ display_text: text, url: btn.url, merchant_url: btn.url }),
				}
			}
			if (btn.copy || btn.copyCode) {
				return {
					name: 'cta_copy',
					buttonParamsJson: JSON.stringify({ display_text: text, copy_code: btn.copy || btn.copyCode }),
				}
			}
			if (btn.call || btn.phone) {
				return {
					name: 'cta_call',
					buttonParamsJson: JSON.stringify({ display_text: text, phone_number: btn.call || btn.phone }),
				}
			}
			if (btn.sections || btn.rows) {
				const sections = btn.sections
					? btn.sections
					: [{ title: btn.sectionTitle || 'Menu', rows: btn.rows || [] }]
				return {
					name: 'single_select',
					buttonParamsJson: JSON.stringify({
						title: btn.title || btn.buttonText || text || 'Pilih',
						sections,
					}),
				}
			}
			return {
				name: 'quick_reply',
				buttonParamsJson: JSON.stringify({ display_text: text, id: btn.id || btn.buttonId || `btn_${i}` }),
			}
		})

	const origSendMessage = conn.sendMessage.bind(conn)

	const sock = Object.defineProperties(conn, {
		chats: {
			value: { ...(options.chats || {}) },
			writable: true,
		},
		decodeJid: {
			value(jid: any) {
				if (!jid || typeof jid !== 'string') return (!nullish(jid) && jid) || null
				if (/:\d+@/gi.test(jid)) {
					const decode: any = jidDecode(jid) || {}
					return ((decode.user && decode.server && decode.user + '@' + decode.server) || jid).trim()
				}
				return jid.trim()
			},
		},
		getJid: {
			value(jid: any) {
				if (!jid || typeof jid !== 'string') return jid
				const clean = conn.decodeJid(jid)
				if (clean && clean.endsWith('@lid')) {
					const mapped = conn.isLid?.get(clean)
					if (mapped) return mapped
				}
				return clean
			},
		},
		logger: {
			get() {
				return {
					info(...args: any[]) {
						console.log('[INFO]', util.format(...args))
					},
					error(...args: any[]) {
						console.error('[ERROR]', util.format(...args))
					},
					warn(...args: any[]) {
						console.warn('[WARN]', util.format(...args))
					},
					trace(...args: any[]) {
						console.log('[TRACE]', util.format(...args))
					},
					debug(...args: any[]) {
						console.log('[DEBUG]', util.format(...args))
					},
				}
			},
			enumerable: true,
		},
		sendMessage: {
			async value(jid: string, content: any, opts: any = {}) {
				if (content && typeof content === 'object') {
					if (Array.isArray(content.buttons) && !content.buttonsMessage) {
						return conn.sendButtons(jid, content, opts)
					}
					if (content.type === 'carousel' || content.carousel) {
						return conn.sendButtons(jid, content, opts)
					}
					if (content.type === 'list') {
						return conn.sendList(jid, content, opts)
					}
				}
				return origSendMessage(jid, content, opts)
			},
		},
		sendButtons: {
			async value(jid: string, content: any = {}, opts: any = {}) {
				if (content.type === 'carousel' || content.carousel) {
					const cardsData = content.carousel || content.cards || []
					const cards = await Promise.all(
						cardsData.map(async (card: any) => {
							const mediaHeader = await buildHeader(card)
							return {
								header: {
									title: card.title || '',
									hasMediaAttachment: mediaHeader.hasMediaAttachment || false,
									...(mediaHeader.imageMessage && { imageMessage: mediaHeader.imageMessage }),
									...(mediaHeader.videoMessage && { videoMessage: mediaHeader.videoMessage }),
								},
								body: { text: card.body || card.text || '' },
								footer: { text: card.footer || content.footer || '' },
								nativeFlowMessage: {
									buttons: convertButtons(card.buttons || []),
									messageParamsJson: '',
								},
							}
						})
					)
					const msg = generateWAMessageFromContent(
						jid,
						{
							viewOnceMessage: {
								message: {
									interactiveMessage: proto.Message.InteractiveMessage.create({
										body: { text: content.text || '' },
										footer: { text: content.footer || '' },
										carouselMessage: { cards } as any,
									}),
								},
							},
						},
						{ userJid: conn.user?.id, quoted: opts.quoted }
					)
					return conn.relayMessage(jid, msg.message, {
						messageId: msg.key.id,
						additionalNodes: [bizNode, ...(opts.additionalNodes || [])],
					})
				}

				const header = await buildHeader(content)
				const buttons = convertButtons(content.buttons || [])
				const msg = generateWAMessageFromContent(
					jid,
					{
						viewOnceMessage: {
							message: {
								interactiveMessage: proto.Message.InteractiveMessage.create({
									header: {
										title: content.title || '',
										subtitle: content.subtitle || '',
										hasMediaAttachment: header.hasMediaAttachment || false,
										...(header.imageMessage && { imageMessage: header.imageMessage }),
										...(header.videoMessage && { videoMessage: header.videoMessage }),
										...(header.documentMessage && { documentMessage: header.documentMessage }),
									},
									body: { text: content.text || content.caption || '' },
									footer: { text: content.footer || '' },
									nativeFlowMessage: {
										buttons,
										messageParamsJson: JSON.stringify(content.messageParams || {}),
									},
								}),
							},
						},
					},
					{ userJid: conn.user?.id, quoted: opts.quoted }
				)
				return conn.relayMessage(jid, msg.message, {
					messageId: msg.key.id,
					additionalNodes: [bizNode, ...(opts.additionalNodes || [])],
				})
			},
		},
		sendList: {
			async value(jid: string, content: any = {}, opts: any = {}) {
				return conn.sendButtons(
					jid,
					{
						title: content.title || '',
						text: content.text || '',
						footer: content.footer || '',
						buttons: [
							{
								name: 'single_select',
								buttonParamsJson: JSON.stringify({
									title: content.buttonText || 'Pilih Menu',
									sections: content.sections || [],
								}),
							},
						],
					},
					opts
				)
			},
		},
		getFile: {
			async value(PATH: any, saveToFile = false) {
				let res: any
				let filename: any
				const data: Buffer = Buffer.isBuffer(PATH)
					? PATH
					: PATH instanceof ArrayBuffer
						? Buffer.from(PATH)
						: /^data:.*?\/.*?;base64,/i.test(PATH)
							? Buffer.from(PATH.split(',')[1], 'base64')
							: /^https?:\/\//.test(PATH)
								? Buffer.from(await (res = await fetch(PATH)).arrayBuffer())
								: fs.existsSync(PATH)
									? ((filename = PATH), fs.readFileSync(PATH))
									: typeof PATH === 'string'
										? Buffer.from(PATH)
										: Buffer.alloc(0)

				if (!Buffer.isBuffer(data)) throw new TypeError('Result is not a buffer')
				const type = (await fileTypeFromBuffer(data)) || {
					mime: 'application/octet-stream',
					ext: 'bin',
				}
				if (data && saveToFile && !filename) {
					const tmpDir = path.join(process.cwd(), 'tmp')
					if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true })
					filename = path.join(tmpDir, Date.now() + '.' + type.ext)
					await fs.promises.writeFile(filename, data)
				}
				return {
					res,
					filename,
					...type,
					data,
					deleteFile() {
						return filename && fs.promises.unlink(filename).catch(() => {})
					},
				}
			},
		},
		sendFile: {
			async value(jid: string, filePath: any, filename = '', caption = '', quoted?: any, ptt = false, options: any = {}) {
				const type = await conn.getFile(filePath, true)
				let { res, data: file, filename: pathFile } = type
				if ((res && res.status !== 200) || file.length <= 0) {
					throw new Error('Failed to fetch file')
				}
				let mtype = ''
				const mimetype = options.mimetype || type.mime
				if (/webp/.test(type.mime) || (/image/.test(type.mime) && options.asSticker)) mtype = 'sticker'
				else if (/image/.test(type.mime) || (/webp/.test(type.mime) && options.asImage)) mtype = 'image'
				else if (/video/.test(type.mime)) mtype = 'video'
				else if (/audio/.test(type.mime)) mtype = 'audio'
				else mtype = 'document'
				if (options.asDocument) mtype = 'document'

				const message = {
					...options,
					caption,
					ptt,
					[mtype]: { url: pathFile },
					mimetype,
					fileName: filename || (pathFile ? path.basename(pathFile) : 'file'),
				}
				try {
					return await origSendMessage(jid, message, { quoted, ...options })
				} finally {
					await type.deleteFile()
				}
			},
		},
		reply: {
			value(jid: string, text = '', quoted?: any, options: any = {}) {
				return Buffer.isBuffer(text)
					? conn.sendFile(jid, text, 'file', '', quoted, false, options)
					: origSendMessage(
							jid,
							{
								...options,
								text,
								mentions: options.mentions || conn.parseMention(text),
							},
							{ quoted, ...options }
						)
			},
		},
		copyNForward: {
			async value(jid: string, message: any, forceForward = false, options: any = {}) {
				let vtype
				if (options.readViewOnce) {
					message.message =
						message.message && message.message.ephemeralMessage && message.message.ephemeralMessage.message
							? message.message.ephemeralMessage.message
							: message.message || undefined
					vtype = Object.keys(message.message.viewOnceMessage.message)[0]
					if (message.message?.ignore) delete message.message.ignore
					delete message.message.viewOnceMessage.message[vtype].viewOnce
					message.message = { ...message.message.viewOnceMessage.message }
				}
				const mtype = Object.keys(message.message)[0]
				const content = generateForwardMessageContent(message, forceForward)
				const ctype = Object.keys(content)[0]
				let context = {}
				if (mtype !== 'conversation') context = message.message[mtype].contextInfo || {}
				content[ctype].contextInfo = { ...context, ...(content[ctype].contextInfo || {}) }
				const waMessage = generateWAMessageFromContent(jid, content, {
					...options,
					userJid: conn.user?.jid,
				})
				await conn.relayMessage(jid, waMessage.message, { messageId: waMessage.key.id })
				return waMessage
			},
		},
		cMod: {
			value(jid: string, message: any, text = '', sender = conn.user?.jid, options: any = {}) {
				const copy = message.toJSON()
				const mtype = Object.keys(copy.message)[0]
				const isEphemeral = false
				let msg = isEphemeral ? copy.message.ephemeralMessage.message : copy.message
				const content = msg[mtype]
				if (typeof content === 'string') msg[mtype] = text || content
				else if (content.caption) content.caption = text || content.caption
				else if (content.text) content.text = text || content.text
				copy.key.remoteJid = jid
				copy.key.fromMe = areJidsSameUser(sender, conn.user?.id) || false
				return proto.WebMessageInfo.fromObject(copy)
			},
		},
		downloadM: {
			async value(m: any, type: any, saveToFile?: any) {
				if (!m || !(m.url || m.directPath)) return Buffer.alloc(0)
				const stream = await downloadContentFromMessage(m, type)
				let buffer = Buffer.from([])
				for await (const chunk of stream) {
					buffer = Buffer.concat([buffer, chunk])
				}
				if (saveToFile) {
					const tmpDir = path.join(process.cwd(), 'tmp')
					if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true })
					const filename = typeof saveToFile === 'string' ? saveToFile : path.join(tmpDir, `${Date.now()}.bin`)
					await fs.promises.writeFile(filename, buffer)
					return filename
				}
				return buffer
			},
		},
		parseMention: {
			value(text = '') {
				return [...text.matchAll(/@([0-9]{5,16}|0)/g)].map((v) => v[1] + '@s.whatsapp.net')
			},
		},
		getName: {
			value(jid = '', withoutContact = false) {
				jid = conn.decodeJid(jid)
				withoutContact = conn.withoutContact || withoutContact
				let v: any
				if (jid.endsWith('@g.us')) {
					v = conn.chats[jid] || {}
					if (!(v.name || v.subject)) {
						conn.groupMetadata(jid).then((meta: any) => {
							if (meta) conn.chats[jid] = { ...(conn.chats[jid] || {}), metadata: meta, subject: meta.subject }
						}).catch(() => {})
					}
					return v.name || v.subject || jid.split('@')[0]
				}
				v = jid === '0@s.whatsapp.net' ? { jid, vname: 'WhatsApp' } : areJidsSameUser(jid, conn.user?.id) ? conn.user : conn.chats[jid] || {}
				return (
					(withoutContact ? '' : v.name) ||
					v.subject ||
					v.vname ||
					v.notify ||
					v.verifiedName ||
					PhoneNumber('+' + jid.replace('@s.whatsapp.net', '')).getNumber('international') ||
					jid.split('@')[0]
				)
			},
		},
		pushMessage: {
			async value(m: any) {
				if (!m) return
				if (!Array.isArray(m)) m = [m]
				for (const message of m) {
					try {
						if (!message) continue
						if (message.messageStubType && message.messageStubType != 0) {
							conn.processMessageStubType(message).catch(() => {})
						}
						const msgType = Object.keys(message.message || {})
						const mtype =
							(!['senderKeyDistributionMessage', 'messageContextInfo'].includes(msgType[0]) && msgType[0]) ||
							(msgType.length >= 3 && msgType[1] !== 'messageContextInfo' && msgType[1]) ||
							msgType[msgType.length - 1]
						const chat = conn.decodeJid(message.key.remoteJid || message.message?.senderKeyDistributionMessage?.groupId || '')
						if (!chat || chat === 'status@broadcast') continue
						const isGroup = chat.endsWith('@g.us')
						if (!conn.chats[chat]) conn.chats[chat] = { id: chat, isChats: true }
						if (!conn.chats[chat].messages) conn.chats[chat].messages = {}
						if (message.key?.id) conn.chats[chat].messages[message.key.id] = message
						if (isGroup && !conn.chats[chat].metadata) {
							conn.groupMetadata(chat).then((meta: any) => {
								if (meta) conn.chats[chat].metadata = meta
							}).catch(() => {})
						}
						void mtype
					} catch {}
				}
			},
		},
		loadMessage: {
			value(messageID: string) {
				const found: any = Object.entries(conn.chats)
					.filter(([, chat]: any) => typeof chat?.messages === 'object')
					.find(([, chat]: any) => Object.entries(chat.messages).find(([k, v]: any) => k === messageID || v?.key?.id === messageID))
				return found?.[1]?.messages?.[messageID]
			},
		},
		processMessageStubType: {
			async value(m: any) {
				if (!m.messageStubType) return
				const chat = conn.decodeJid(m.key.remoteJid || m.message?.senderKeyDistributionMessage?.groupId || '')
				if (!chat || chat === 'status@broadcast') return
			},
		},
		insertAllGroup: {
			async value() {
				const groups = (await conn.groupFetchAllParticipating().catch(() => ({}))) || {}
				for (const group in groups) {
					conn.chats[group] = {
						...(conn.chats[group] || {}),
						id: group,
						subject: groups[group].subject,
						isChats: true,
						metadata: groups[group],
					}
				}
				return conn.chats
			},
		},
		serializeM: {
			value(m: any) {
				return smsg(conn, m)
			},
		},
	})

	if (sock.user?.id) sock.user.jid = sock.decodeJid(sock.user.id)
	store.bind(sock)
	return sock
}

export function smsg(conn: any, m: any) {
	if (!m) return m
	const M = proto.WebMessageInfo
	m = M.create(m)
	m.message = parseMessage(m.message)
	Object.defineProperty(m, 'conn', {
		enumerable: false,
		writable: true,
		value: conn,
	})
	let protocolMessageKey: any
	if (m.message) {
		if (m.mtype === 'protocolMessage' && m.msg?.key) {
			protocolMessageKey = m.msg.key
			if (protocolMessageKey === 'status@broadcast') protocolMessageKey.remoteJid = m.chat
			if (!protocolMessageKey.participant || protocolMessageKey.participant === 'status_me') protocolMessageKey.participant = m.sender
			protocolMessageKey.fromMe = conn.decodeJid(protocolMessageKey.participant) === conn.decodeJid(conn.user?.id)
			if (!protocolMessageKey.fromMe && protocolMessageKey.remoteJid === conn.decodeJid(conn.user?.id)) {
				protocolMessageKey.remoteJid = m.sender
			}
		}
		if (m.quoted && !m.quoted.mediaMessage) delete m.quoted.download
	}
	if (!m.mediaMessage) delete m.download

	try {
		if (protocolMessageKey && m.mtype === 'protocolMessage') conn.ev.emit('message.delete', protocolMessageKey)
	} catch {}
	return m
}

export function serialize() {
	const MediaType = ['imageMessage', 'videoMessage', 'audioMessage', 'stickerMessage', 'documentMessage']

	return Object.defineProperties(proto.WebMessageInfo.prototype, {
		conn: { value: undefined, enumerable: false, writable: true },
		id: {
			get() {
				return this.key?.id
			},
		},
		isBaileys: {
			get() {
				return Boolean(this.id && (this.id.startsWith('BAE5') || this.id.startsWith('3EB0')))
			},
		},
		chat: {
			get() {
				return this.conn?.getJid(this.key?.remoteJidAlt?.endsWith('@s.whatsapp.net') ? this.key.remoteJidAlt : this.key?.remoteJid)
			},
		},
		isGroup: {
			get() {
				return this.chat?.endsWith('@g.us')
			},
			enumerable: true,
		},
		sender: {
			get() {
				return this.conn?.getJid(this.key?.participantAlt || this.participant || this.key?.participant || this.chat)
			},
			enumerable: true,
		},
		fromMe: {
			get() {
				return areJidsSameUser(this.conn?.user?.jid, this.sender) || this.key?.fromMe || false
			},
		},
		mtype: {
			get() {
				if (!this.message) return ''
				const type = Object.keys(this.message)
				return (
					(!['senderKeyDistributionMessage', 'messageContextInfo'].includes(type[0]) && type[0]) ||
					(type.length >= 3 && type[1] !== 'messageContextInfo' && type[1]) ||
					type[type.length - 1]
				)
			},
			enumerable: true,
		},
		msg: {
			get() {
				if (!this.message) return null
				return parseMessage(this.message[this.mtype])
			},
		},
		mediaMessage: {
			get() {
				if (!this.message) return null
				const extracted = extractMessageContent(this.message)
				const msgObj = this.msg?.url || this.msg?.directPath ? { ...this.message } : extracted || null
				if (!msgObj) return null
				if (Object.keys(msgObj).some((k) => MediaType.includes(k))) return msgObj
				if (extracted && Object.keys(extracted).some((k) => MediaType.includes(k))) return extracted
				return null
			},
			enumerable: true,
		},
		mediaType: {
			get() {
				const message = this.mediaMessage
				if (!message) return null
				return Object.keys(message).find((k) => MediaType.includes(k)) || null
			},
			enumerable: true,
		},
		quoted: {
			get() {
				const self = this
				const msg = self.msg
				const contextInfo = msg?.contextInfo
				const quoted = parseMessage(contextInfo?.quotedMessage)
				if (!msg || !contextInfo || !quoted) return null
				const type =
					getContentType(quoted) ||
					Object.keys(quoted).find((k) => !['senderKeyDistributionMessage', 'messageContextInfo'].includes(k)) ||
					Object.keys(quoted)[0]
				const q = quoted[type]
				const text = typeof q === 'string' ? q : q?.text
				return Object.defineProperties(JSON.parse(JSON.stringify(typeof q === 'string' ? { text: q } : q || {})), {
					mtype: {
						get() {
							return type
						},
						enumerable: true,
					},
					mediaMessage: {
						get() {
							const extracted = extractMessageContent(quoted)
							const msgObj = q?.url || q?.directPath ? { ...quoted } : extracted || null
							if (!msgObj) return null
							if (Object.keys(msgObj).some((k) => MediaType.includes(k))) return msgObj
							if (extracted && Object.keys(extracted).some((k) => MediaType.includes(k))) return extracted
							return null
						},
						enumerable: true,
					},
					mediaType: {
						get() {
							const message = this.mediaMessage
							if (!message) return null
							return Object.keys(message).find((k) => MediaType.includes(k)) || null
						},
						enumerable: true,
					},
					id: {
						get() {
							return contextInfo.stanzaId
						},
						enumerable: true,
					},
					chat: {
						get() {
							return self.conn?.getJid(contextInfo.remoteJid || self.chat)
						},
						enumerable: true,
					},
					sender: {
						get() {
							return self.conn?.getJid(contextInfo.participant || this.chat)
						},
						enumerable: true,
					},
					fromMe: {
						get() {
							return areJidsSameUser(this.sender, self.conn?.user?.jid)
						},
						enumerable: true,
					},
					text: {
						get() {
							return text || this.caption || this.contentText || this.selectedDisplayText || ''
						},
						enumerable: true,
					},
					mentionedJid: {
						get() {
							const raw = q?.contextInfo?.mentionedJid || []
							return raw.map((jid: any) => self.conn?.getJid(jid))
						},
						enumerable: true,
					},
					vM: {
						get() {
							return proto.WebMessageInfo.create({
								key: { fromMe: this.fromMe, remoteJid: this.chat, id: this.id },
								message: quoted,
								...(self.isGroup ? { participant: this.sender } : {}),
							})
						},
					},
					download: {
						value(saveToFile = false) {
							const mtype = this.mediaType
							const mediaMsg = mtype ? this.mediaMessage?.[mtype] : null
							if (!mtype || !mediaMsg) return Promise.resolve(null)
							return self.conn?.downloadM(mediaMsg, mtype.replace(/message/i, ''), saveToFile)
						},
						enumerable: true,
						configurable: true,
					},
					reply: {
						value(text: any, chatId?: any, options?: any) {
							return self.conn?.reply(chatId || this.chat, text, this.vM, options)
						},
						enumerable: true,
					},
					delete: {
						value() {
							return self.conn?.sendMessage(this.chat, { delete: this.vM.key })
						},
						enumerable: true,
					},
				})
			},
			enumerable: true,
		},
		_text: { value: null, writable: true },
		text: {
			get() {
				const msg = this.msg
				const text =
					(typeof msg === 'string' ? msg : msg?.text) ||
					msg?.caption ||
					msg?.contentText ||
					msg?.selectedDisplayText ||
					msg?.hydratedTemplate?.hydratedContentText ||
					''
				if (typeof this._text === 'string') return this._text
				return text
			},
			set(str) {
				this._text = str
			},
			enumerable: true,
		},
		mentionedJid: {
			get() {
				const raw = this.msg?.contextInfo?.mentionedJid || []
				return raw.map((jid: any) => this.conn?.getJid(jid))
			},
			enumerable: true,
		},
		name: {
			get() {
				return (!nullish(this.pushName) && this.pushName) || this.conn?.getName(this.sender)
			},
			enumerable: true,
		},
		download: {
			value(saveToFile = false) {
				const mtype = this.mediaType
				const mediaMsg = mtype ? this.mediaMessage?.[mtype] : null
				if (!mtype || !mediaMsg) return Promise.resolve(null)
				return this.conn?.downloadM(mediaMsg, mtype.replace(/message/i, ''), saveToFile)
			},
			enumerable: true,
			configurable: true,
		},
		reply: {
			value(text: any, chatId?: any, options?: any) {
				return this.conn?.reply(chatId || this.chat, text, this, options)
			},
		},
		edit: {
			value(text: any, key: any) {
				return this.conn?.sendMessage(this.chat, { text, edit: key })
			},
		},
		react: {
			value(emoji: string) {
				return this.conn?.sendMessage(this.chat, { react: { text: emoji, key: this.key } })
			},
		},
		copyNForward: {
			value(jid: string, forceForward = false, options: any = {}) {
				return this.conn?.copyNForward(jid, this, forceForward, options)
			},
			enumerable: true,
		},
		delete: {
			value() {
				return this.conn?.sendMessage(this.chat, { delete: this.key })
			},
			enumerable: true,
		},
	})
}

export function protoType() {
	;(String.prototype as any).isNumber = (Number.prototype as any).isNumber = isNumber
	;(String.prototype as any).capitalize = function capitalize() {
		return this.charAt(0).toUpperCase() + this.slice(1)
	}
	;(String.prototype as any).decodeJid = function decodeJid() {
		if (/:\d+@/gi.test(this)) {
			const decode: any = jidDecode(this) || {}
			return ((decode.user && decode.server && decode.user + '@' + decode.server) || this).trim()
		}
		return this.trim()
	}
	;(Number.prototype as any).toTimeString = function toTimeString() {
		const seconds = Math.floor((this / 1000) % 60)
		const minutes = Math.floor((this / (60 * 1000)) % 60)
		const hours = Math.floor((this / (60 * 60 * 1000)) % 24)
		const days = Math.floor(this / (24 * 60 * 60 * 1000))
		return (
			(days ? `${days} hari ` : '') +
			(hours ? `${hours} jam ` : '') +
			(minutes ? `${minutes} menit ` : '') +
			(seconds ? `${seconds} detik` : '')
		).trim()
	}
	;(Number.prototype as any).getRandom = (String.prototype as any).getRandom = (Array.prototype as any).getRandom = getRandom
}
