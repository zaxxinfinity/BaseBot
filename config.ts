/*
 Base : ZynnShima
 Type : Plugins ESM
 Bahasa : TypeScript

BASE FREE JANGAN DIJUAL BELIKAN!!
*/

import 'dotenv/config'
import { watchFile, unwatchFile } from 'fs'
import chalk from 'chalk'
import { fileURLToPath } from 'url'

global.pairingCode = true
global.pairingNumber = process.env.PAIRING_NUMBER || '62xxx'

global.owner = [
	['62xxxx', 'ZynnShima', true]
]
global.mods = []

global.namebot = 'Shima Rin'
global.author = 'ZynnShima'
global.thumbnail = 'https://raw.githubusercontent.com/zaxxinfinity/tourl/main/1796950644096.jpg'

global.wait = 'Sedang memproses, tunggu sebentar...'
global.eror = 'Terjadi kesalahan pada sistem.'

global.stickpack = 'Created By'
global.stickauth = global.namebot

global.prefix = new RegExp('^[' + '!#$%&*+./:?~\\-'.replace(/[|\\{}[\]()^$+*?.-]/g, '\\$&') + ']')
global.multiprefix = true

const file = fileURLToPath(import.meta.url)
watchFile(file, () => {
	unwatchFile(file)
	console.log(chalk.redBright("Update 'config.ts'"))
	import(`${file}?update=${Date.now()}`)
})
