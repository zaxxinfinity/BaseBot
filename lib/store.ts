/*
 Base : ZynnShima
 Type : Plugins ESM
 Bahasa : TypeScript

BASE FREE JANGAN DIJUAL BELIKAN!!
*/

import { areJidsSameUser } from 'baileys'

function bind(conn: any) {
	if (!conn.chats) conn.chats = {}

	function updateNameToDb(contacts: any) {
		if (!contacts) return
		try {
			const list = contacts.contacts || contacts
			for (const contact of list) {
				const id = conn.decodeJid(contact.id)
				if (!id || id === 'status@broadcast') continue
				let chat = conn.chats[id]
				if (!chat) chat = conn.chats[id] = { ...contact, id }
				conn.chats[id] = {
					...chat,
					...contact,
					id,
					...(id.endsWith('@g.us')
						? { subject: contact.subject || contact.name || chat.subject || '' }
						: { name: contact.notify || contact.name || chat.name || chat.notify || '' }),
				}
			}
		} catch (e) {
			console.error(e)
		}
	}

	conn.ev.on('contacts.upsert', updateNameToDb)
	conn.ev.on('groups.update', updateNameToDb)
	conn.ev.on('contacts.set', updateNameToDb)

	conn.ev.on('chats.set', async ({ chats }: any) => {
		try {
			for (let { id, name, readOnly } of chats) {
				id = conn.decodeJid(id)
				if (!id || id === 'status@broadcast') continue
				const isGroup = id.endsWith('@g.us')
				let chat = conn.chats[id]
				if (!chat) chat = conn.chats[id] = { id }
				chat.isChats = !readOnly
				if (name) chat[isGroup ? 'subject' : 'name'] = name
				if (isGroup) {
					const metadata = await conn.groupMetadata(id).catch(() => null)
					if (name || metadata?.subject) chat.subject = name || metadata.subject
					if (metadata) chat.metadata = metadata
				}
			}
		} catch (e) {
			console.error(e)
		}
	})

	conn.ev.on('group-participants.update', async ({ id, participants, action }: any) => {
		if (!id) return
		id = conn.decodeJid(id)
		if (id === 'status@broadcast') return
		if (!(id in conn.chats)) conn.chats[id] = { id }
		const chat = conn.chats[id]
		chat.isChats = true

		let metadata = chat.metadata
		if (!metadata) {
			try {
				metadata = await conn.groupMetadata(id)
				chat.metadata = metadata
				chat.subject = metadata.subject
			} catch {}
		}

		const getPId = (p: any) => (typeof p === 'string' ? p : p?.id || p?.jid || p?.phoneNumber || p?.lid)
		const matchP = (x: any, pId: string) => {
			if (!x || !pId) return false
			const cleanP = conn.decodeJid(pId)
			const xIds = [x.id, x.lid, x.phoneNumber, x.jid].filter(Boolean).map((j: any) => conn.decodeJid(j))
			return xIds.some((xi: string) => xi === cleanP || areJidsSameUser(xi, cleanP))
		}

		if (metadata?.participants) {
			switch (action) {
				case 'add':
				case 'revoked_membership_requests':
					for (const p of participants) {
						const pId = getPId(p)
						if (!metadata.participants.find((x: any) => matchP(x, pId))) {
							metadata.participants.push(typeof p === 'object' && p ? p : { id: conn.decodeJid(pId), admin: null })
						}
					}
					break
				case 'promote':
				case 'demote':
					for (const p of participants) {
						const pId = getPId(p)
						const target = metadata.participants.find((x: any) => matchP(x, pId))
						if (target) target.admin = action === 'promote' ? 'admin' : null
					}
					break
				case 'remove':
					metadata.participants = metadata.participants.filter((a: any) => !participants.some((p: any) => matchP(a, getPId(p))))
					break
			}
		}
	})

	conn.ev.on('groups.update', (updates: any) => {
		for (const update of updates) {
			const id = conn.decodeJid(update.id)
			if (!id || id === 'status@broadcast' || !id.endsWith('@g.us')) continue
			let chat = conn.chats[id]
			if (!chat) chat = conn.chats[id] = { id }
			chat.isChats = true
			chat.metadata = { ...(chat.metadata || {}), ...update }
			if (update.subject) chat.subject = update.subject
		}
	})

	conn.ev.on('chats.upsert', (chatsUpsert: any) => {
		try {
			const { id } = chatsUpsert
			if (!id || id === 'status@broadcast') return
			conn.chats[id] = { ...(conn.chats[id] || {}), ...chatsUpsert, isChats: true }
		} catch (e) {
			console.error(e)
		}
	})
}

export default { bind }
