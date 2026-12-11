/*
 Base : ZynnShima
 Type : Plugins ESM
 Bahasa : TypeScript

BASE FREE JANGAN DIJUAL BELIKAN!!
*/

export {}

declare global {
	var __filenameHelper: (pathURL?: string, rmPrefix?: boolean) => string
	var __dirnameHelper: (pathURL: string) => string
	var __require: (dir?: string) => NodeRequire
	var _attachedHandlers: any
	var author: string
	var conn: any
	var db: any
	var dfail: (type: string, m: any, conn: any) => any
	var loadDatabase: () => Promise<any>
	var mods: string[]
	var multiprefix: boolean
	var namebot: string
	var owner: [string, string, boolean][]
	var pairingCode: boolean
	var pairingNumber: string
	var plugins: Record<string, any>
	var pluginLoadErrors: Record<string, string>
	var pluginsReady: Promise<void>
	var prefix: RegExp
	var reload: (ev: any, filename: any) => Promise<void>
	var reloadHandler: (restatConn?: boolean, skipImport?: boolean) => Promise<boolean>
	var stickauth: string
	var stickpack: string
	var support: Record<string, boolean>
	var thumbnail: string
	var wait: string
	var eror: string
}
