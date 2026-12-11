/*
 Base : ZynnShima
 Type : Plugins ESM
 Bahasa : TypeScript

BASE FREE JANGAN DIJUAL BELIKAN!!
*/

import './config.ts'
import { createRequire } from 'module'
import path, { join } from 'path'
import { fileURLToPath, pathToFileURL } from 'url'
import { platform } from 'process'
import fs from 'fs'
import chalk from 'chalk'
import pino from 'pino'
import ts from 'typescript'
import {
	useMultiFileAuthState,
	Browsers,
	fetchLatestBaileysVersion,
	makeCacheableSignalKeyStore,
	DisconnectReason,
} from 'baileys'
import { makeWASocket, protoType, serialize } from './lib/simple.ts'
import { JsonDatabase } from './lib/database.ts'

const getFilename = (pathURL = import.meta.url, rmPrefix = platform !== 'win32') => {
	return rmPrefix ? (/file:\/\/\//.test(pathURL) ? fileURLToPath(pathURL) : pathURL) : pathToFileURL(pathURL).toString()
}

const getDirname = (pathURL: string) => {
	return path.dirname(getFilename(pathURL, true))
}

global.__filenameHelper = getFilename
global.__dirnameHelper = getDirname
global.__require = function require(dir = import.meta.url) {
	return createRequire(dir)
}

protoType()
serialize()

const __dirname = getDirname(import.meta.url)

global.db = new JsonDatabase(join(__dirname, 'database', 'database.json'))

global.loadDatabase = async function loadDatabase() {
	if (global.db.READ) {
		return new Promise((resolve) => {
			const timer = setInterval(async () => {
				if (!global.db.READ) {
					clearInterval(timer)
					resolve(global.db.data == null ? global.loadDatabase() : global.db.data)
				}
			}, 1000)
		})
	}
	if (global.db.data !== null) return global.db.data
	global.db.READ = true
	await global.db.read().catch(console.error)
	global.db.READ = null
	global.db.data = {
		users: {},
		chats: {},
		stats: {},
		settings: {},
		...(global.db.data || {}),
	}
	return global.db.data
}

await global.loadDatabase()

const cleanPairingNum = String(global.pairingNumber || '').replace(/[^0-9]/g, '')
const usePairing = Boolean(global.pairingCode && cleanPairingNum.length >= 8)

console.log(chalk.cyan('[INIT] Initializing ZynnShima Base Bot...'))
console.log(chalk.magenta(`[INIT] Bot Name : ${global.namebot}`))
console.log(chalk.magenta(`[INIT] Author   : ${global.author}`))

let { state, saveCreds } = await useMultiFileAuthState(join(__dirname, 'sessions'))
const { version } = await fetchLatestBaileysVersion()

const connectionOptions: any = {
	auth: {
		creds: state.creds,
		keys: makeCacheableSignalKeyStore(state.keys, pino().child({ level: 'fatal', stream: 'store' })),
	},
	version,
	logger: pino({ level: 'silent' }),
	browser: Browsers.macOS('Safari'),
	generateHighQualityLinkPreview: true,
	syncFullHistory: false,
	shouldSyncHistoryMessage: () => false,
	markOnlineOnConnect: true,
	connectTimeoutMs: 60000,
	keepAliveIntervalMs: 30000,
	retryRequestDelayMs: 1000,
	maxMsgRetryCount: 5,
	printQRInTerminal: !usePairing,
	defaultQueryTimeoutMs: 60000,
	emitOwnEvents: true,
}

global.conn = makeWASocket(connectionOptions)

let reconnectAttempts = 0
const MAX_RECONNECT_ATTEMPTS = 10
let isReconnecting = false
let pairingRequested = false

async function requestPairingIfNeeded() {
	if (!usePairing || pairingRequested || global.conn?.authState?.creds?.registered) return
	pairingRequested = true
	setTimeout(async () => {
		try {
			const code = await global.conn.requestPairingCode(cleanPairingNum)
			const formatted = code.match(/.{1,4}/g)?.join('-') || code
			console.log(chalk.greenBright(`[PAIRING] Pairing Code (${cleanPairingNum}) : ${formatted}`))
			console.log(chalk.cyan('[PAIRING] Buka WhatsApp > Perangkat Tertaut > Tautkan dengan nomor telepon'))
		} catch (e: any) {
			pairingRequested = false
			console.error(chalk.red('[PAIRING ERROR]'), e?.message || e)
		}
	}, 4000)
}

async function handleReconnect() {
	if (isReconnecting) return
	isReconnecting = true
	try {
		reconnectAttempts++
		if (reconnectAttempts > MAX_RECONNECT_ATTEMPTS) {
			console.log(chalk.red('[RECONNECT] Max attempts reached. Waiting 60s before retry...'))
			setTimeout(() => {
				reconnectAttempts = 0
				void handleReconnect()
			}, 60000)
			return
		}

		try {
			global.conn?.ev?.removeAllListeners()
			if (global.conn?.ws) global.conn.ws.close()
		} catch {}

		const delayMs = Math.min(3000 * reconnectAttempts, 30000)
		await new Promise((r) => setTimeout(r, delayMs))

		const newAuth = await useMultiFileAuthState(join(__dirname, 'sessions'))
		state = newAuth.state
		saveCreds = newAuth.saveCreds

		connectionOptions.auth = {
			creds: state.creds,
			keys: makeCacheableSignalKeyStore(state.keys, pino().child({ level: 'fatal', stream: 'store' })),
		}

		await global.reloadHandler(true, true)
	} catch (err: any) {
		console.error(chalk.red('[RECONNECT ERROR]'), err?.message || err)
	} finally {
		isReconnecting = false
	}
}

async function connectionUpdateHandler(update: any) {
	const { connection, lastDisconnect, isNewLogin } = update

	if (isNewLogin) global.conn.isInit = true

	if (connection === 'connecting') {
		console.log(chalk.yellow('Connecting to WhatsApp...'))
		void requestPairingIfNeeded()
	}

	if (connection === 'open') {
		reconnectAttempts = 0
		pairingRequested = false
		if (global.conn?.user?.id) {
			global.conn.user.jid = global.conn.decodeJid(global.conn.user.id)
		}
		if (global.conn?.user?.lid && global.conn?.user?.jid) {
			global.conn.isLid?.set(global.conn.decodeJid(global.conn.user.lid), global.conn.user.jid)
		}
		console.log(chalk.green(`[CONN] Connected as ${global.conn.user?.jid || 'Unknown'}`))
	}

	if (connection === 'close') {
		const statusCode = lastDisconnect?.error?.output?.statusCode || lastDisconnect?.error?.statusCode
		console.log(chalk.red(`Connection closed. Code: ${statusCode || 'unknown'}`))

		if (statusCode === DisconnectReason.loggedOut) {
			console.log(chalk.red('Session logged out. Delete sessions folder and restart.'))
			return
		}
		await handleReconnect()
	}
}

let isInit = true
let handler: any = await import('./handler.ts')

global.reloadHandler = async function reloadHandler(restatConn = false, skipImport = false) {
	if (!skipImport) {
		try {
			const imported = await import(`./handler.ts?update=${Date.now()}`)
			if (Object.keys(imported || {}).length) handler = imported
		} catch (e) {
			console.error('[HANDLER RELOAD ERROR]', e)
		}
	}

	if (restatConn) {
		const oldChats = global.conn?.chats
		try {
			if (global.conn?.ws) global.conn.ws.close()
			global.conn?.ev?.removeAllListeners()
		} catch {}
		global.conn = makeWASocket(connectionOptions, { chats: oldChats })
	}

	if (global._attachedHandlers?.ev) {
		try {
			const ev = global._attachedHandlers.ev
			ev.off('messages.upsert', global._attachedHandlers.handler)
			ev.off('group-participants.update', global._attachedHandlers.participantsUpdate)
			ev.off('groups.update', global._attachedHandlers.groupsUpdate)
			ev.off('message.delete', global._attachedHandlers.onDelete)
			ev.off('connection.update', global._attachedHandlers.connectionUpdate)
			ev.off('creds.update', global._attachedHandlers.credsUpdate)
		} catch {}
		global._attachedHandlers = null
	}

	const conn = global.conn
	if (!isInit) {
		conn.welcome = 'Selamat datang @user di grup @subject'
		conn.bye = 'Selamat tinggal @user'
	}

	const newHandler = handler.handler.bind(conn)
	const newParticipantsUpdate = handler.participantsUpdate.bind(conn)
	const newGroupsUpdate = handler.groupsUpdate.bind(conn)
	const newOnDelete = handler.deleteUpdate.bind(conn)
	const newConnectionUpdate = connectionUpdateHandler.bind(conn)
	const newCredsUpdate = saveCreds.bind(conn)

	conn.handler = newHandler
	conn.participantsUpdate = newParticipantsUpdate
	conn.groupsUpdate = newGroupsUpdate
	conn.onDelete = newOnDelete
	conn.connectionUpdate = newConnectionUpdate
	conn.credsUpdate = newCredsUpdate

	conn.ev.on('messages.upsert', newHandler)
	conn.ev.on('group-participants.update', newParticipantsUpdate)
	conn.ev.on('groups.update', newGroupsUpdate)
	conn.ev.on('message.delete', newOnDelete)
	conn.ev.on('connection.update', newConnectionUpdate)
	conn.ev.on('creds.update', newCredsUpdate)

	global._attachedHandlers = {
		ev: conn.ev,
		handler: newHandler,
		participantsUpdate: newParticipantsUpdate,
		groupsUpdate: newGroupsUpdate,
		onDelete: newOnDelete,
		connectionUpdate: newConnectionUpdate,
		credsUpdate: newCredsUpdate,
	}

	isInit = false
	return true
}

const pluginFolder = join(__dirname, 'plugins')
const pluginFilter = (filename: string) => /\.ts$/.test(filename)
global.plugins = {}
global.pluginLoadErrors = {}

function collectPluginFiles(dir: string, baseDir = dir): string[] {
	if (!fs.existsSync(dir)) return []
	const out: string[] = []
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const full = join(dir, entry.name)
		if (entry.isDirectory()) {
			out.push(...collectPluginFiles(full, baseDir))
		} else if (entry.isFile() && pluginFilter(entry.name)) {
			out.push(path.relative(baseDir, full).split(path.sep).join('/'))
		}
	}
	return out.sort()
}

async function filesInit() {
	const files = collectPluginFiles(pluginFolder)
	let loaded = 0
	for (const filename of files) {
		try {
			const fileUrl = pathToFileURL(join(pluginFolder, filename)).href
			const mod = await import(fileUrl)
			global.plugins[filename] = mod.default || mod
			loaded++
		} catch (e: any) {
			delete global.plugins[filename]
			global.pluginLoadErrors[filename] = String(e?.message || e).split('\n')[0]
		}
	}
	console.log(chalk.green(`[PLUGINS] Loaded ${loaded}/${files.length} plugins.`))
	const failed = files.length - loaded
	if (failed > 0) {
		console.log(chalk.yellow(`[PLUGINS] ${failed} plugins failed to load:`))
		for (const [name, msg] of Object.entries(global.pluginLoadErrors)) {
			console.log(chalk.yellow(`  - ${name}: ${msg}`))
		}
	}
}

global.pluginsReady = filesInit().catch(console.error)

global.reload = async (_ev: any, filename: any) => {
	if (!filename) return
	const normalizedKey = String(filename).split(path.sep).join('/')
	if (!pluginFilter(normalizedKey)) return

	const fullPath = join(pluginFolder, normalizedKey)
	if (!fs.existsSync(fullPath)) {
		delete global.plugins[normalizedKey]
		console.log(chalk.yellow(`[PLUGINS] Deleted: ${normalizedKey}`))
		return
	}

	const source = fs.readFileSync(fullPath, 'utf8')
	const transpiled = ts.transpileModule(source, {
		fileName: normalizedKey,
		reportDiagnostics: true,
		compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
	})
	const err =
		transpiled.diagnostics && transpiled.diagnostics.length > 0
			? ts.flattenDiagnosticMessageText(transpiled.diagnostics[0].messageText, '\n')
			: null

	if (err) {
		console.error(chalk.red(`[PLUGINS] Syntax error in ${normalizedKey}: ${err}`))
		return
	}

	try {
		const mod = await import(`${pathToFileURL(fullPath).href}?update=${Date.now()}`)
		global.plugins[normalizedKey] = mod.default || mod
		console.log(chalk.cyan(`[PLUGINS] Reloaded: ${normalizedKey}`))
	} catch (e: any) {
		console.error(chalk.red(`[PLUGINS] Reload failed for ${normalizedKey}:`), e?.message || e)
	}
}

Object.freeze(global.reload)
if (fs.existsSync(pluginFolder)) {
	fs.watch(pluginFolder, { recursive: true }, global.reload)
}

await global.pluginsReady
await global.reloadHandler()

process.on('uncaughtException', (err: any) => {
	console.error(chalk.red('[UNCAUGHT EXCEPTION]'), err)
})

process.on('unhandledRejection', (reason: any) => {
	console.error(chalk.red('[UNHANDLED REJECTION]'), reason)
})
