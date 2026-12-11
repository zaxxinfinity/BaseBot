/*
 Base : ZynnShima
 Type : Plugins ESM
 Bahasa : TypeScript

BASE FREE JANGAN DIJUAL BELIKAN!!
*/

import 'dotenv/config'
import './config.ts'
import { Worker } from 'worker_threads'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { watchFile, unwatchFile } from 'fs'
import readline from 'readline'

const green = '\x1b[32m'
const cyan = '\x1b[36m'
const reset = '\x1b[0m'

console.log(`${cyan}
========================================
            BASE BOT WASAP
========================================${reset}
${green}Developer : ZynnShima
Type      : Plugins ESM
Language  : TypeScript
Bot Name  : ${global.namebot}
Status    : Starting Bot...${reset}
`)

const __dirname = dirname(fileURLToPath(import.meta.url))
const rl = readline.createInterface(process.stdin, process.stdout)

let worker: Worker | null = null
let restartTimer: NodeJS.Timeout | null = null
let restarting = false

function clearRestartTimer() {
	if (restartTimer) {
		clearTimeout(restartTimer)
		restartTimer = null
	}
}

async function stopWorker(): Promise<void> {
	const current = worker
	worker = null
	if (!current) return
	try {
		await current.terminate()
	} catch {}
}

function watchForChange(full: string, file: string) {
	unwatchFile(full)
	watchFile(full, () => {
		unwatchFile(full)
		console.log('[INFO] File updated, restarting worker...')
		clearRestartTimer()
		start(file)
	})
}

function start(file: string) {
	if (worker) return
	const full = join(__dirname, file)
	const execArgv = process.execArgv.some((arg) => arg.includes('tsx'))
		? process.execArgv
		: [...process.execArgv, '--import', 'tsx']

	const child = new Worker(full, { execArgv })
	worker = child
	unwatchFile(full)
	clearRestartTimer()

	child.on('message', (msg) => {
		if (child !== worker) return
		if (msg === 'restart' || msg === 'reset') void restart()
	})

	child.on('error', (err) => {
		console.error('[WORKER ERROR]', err)
	})

	child.on('exit', (code) => {
		console.log('[INFO] Worker exited with code', code)
		if (child !== worker) return
		worker = null
		if (code !== 0) {
			clearRestartTimer()
			restartTimer = setTimeout(() => {
				restartTimer = null
				console.log('[INFO] Auto restarting worker...')
				start(file)
			}, 5000)
		}
		watchForChange(full, file)
	})

	if (!rl.listenerCount('line')) {
		rl.on('line', (line) => {
			const cmd = line.trim().toLowerCase()
			if (!cmd) return
			if (cmd === 'exit') {
				console.log('[INFO] Exiting bot...')
				void stopWorker().finally(() => process.exit(0))
				return
			}
			if (cmd === 'restart' || cmd === 'reset') {
				console.log('[INFO] Restarting bot...')
				void restart()
				return
			}
			worker?.postMessage(cmd)
		})
	}
}

async function restart() {
	if (restarting) return
	restarting = true
	try {
		clearRestartTimer()
		await stopWorker()
	} finally {
		restarting = false
	}
	start('main.ts')
}

start('main.ts')
