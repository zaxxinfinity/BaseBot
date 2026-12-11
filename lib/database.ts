/*
 Base : ZynnShima
 Type : Plugins ESM
 Bahasa : TypeScript

BASE FREE JANGAN DIJUAL BELIKAN!!
*/

import fs from 'fs'
import path from 'path'

export class JsonDatabase {
	file: string
	data: any
	READ: boolean | null = null
	private writeTimer: NodeJS.Timeout | null = null

	constructor(filePath = path.join(process.cwd(), 'database', 'database.json')) {
		this.file = filePath
		this.data = null
	}

	async read() {
		const dir = path.dirname(this.file)
		if (!fs.existsSync(dir)) {
			fs.mkdirSync(dir, { recursive: true })
		}
		if (!fs.existsSync(this.file)) {
			this.data = {
				users: {},
				chats: {},
				stats: {},
				settings: {},
			}
			await this.write()
			return this.data
		}
		try {
			const raw = fs.readFileSync(this.file, 'utf8')
			this.data = raw.trim() ? JSON.parse(raw) : {}
		} catch {
			this.data = {}
		}
		return this.data
	}

	async write() {
		if (!this.data) return
		if (this.writeTimer) clearTimeout(this.writeTimer)
		this.writeTimer = setTimeout(() => {
			try {
				const dir = path.dirname(this.file)
				if (!fs.existsSync(dir)) {
					fs.mkdirSync(dir, { recursive: true })
				}
				fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2), 'utf8')
			} catch (e) {
				console.error('[DB WRITE ERROR]', e)
			}
		}, 300)
	}
}

export default function initDatabase(m: any, conn: any) {
	try {
		const defaultUser: Record<string, any> = {
			name: m.name || '',
			exp: 0,
			level: 1,
			limit: 25,
			premium: false,
			premiumTime: 0,
			registered: false,
			banned: false,
			chat: 0,
		}

		const defaultChat: Record<string, any> = {
			sWelcome: '',
			sBye: '',
			isBanned: false,
			welcome: false,
			detect: false,
			delete: false,
			adminonly: false,
		}

		const defaultSettings: Record<string, any> = {
			public: true,
			autoread: true,
			gconly: false,
		}

		if (m.sender && m.sender.includes('@')) {
			let user = global.db.data.users[m.sender]
			if (!user) {
				global.db.data.users[m.sender] = { ...defaultUser }
			} else {
				for (const key of Object.keys(defaultUser)) {
					if (user[key] === undefined) user[key] = defaultUser[key]
				}
			}
		}

		if (m.isGroup && m.chat) {
			let chat = global.db.data.chats[m.chat]
			if (!chat) {
				global.db.data.chats[m.chat] = { ...defaultChat }
			} else {
				for (const key of Object.keys(defaultChat)) {
					if (chat[key] === undefined) chat[key] = defaultChat[key]
				}
			}
		}

		const botJid = conn?.user?.jid || (conn?.user?.id ? conn.decodeJid(conn.user.id) : '')
		if (botJid) {
			let settings = global.db.data.settings[botJid]
			if (!settings) {
				global.db.data.settings[botJid] = { ...defaultSettings }
			} else {
				for (const key of Object.keys(defaultSettings)) {
					if (settings[key] === undefined) settings[key] = defaultSettings[key]
				}
			}
		}
	} catch (e) {
		console.error('[INIT DATABASE ERROR]', e)
	}
}
