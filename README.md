# ZynnShima Base Bot (Plugins ESM - TypeScript)

```
 Base   : ZynnShima
 Type   : Plugins ESM
 Bahasa : TypeScript
 Engine : baileys@latest

 BASE FREE JANGAN DIJUAL BELIKAN!!
```

---

## Credit

- **Creator & Base Author**: Zynn Shima
- **WhatsApp Library**: `baileys@latest`
- **Handler Architecture**: Kaoruko-style ESM Plugin Handler (`conn`)

---

## Script Structure / Struktur Script

```text
zynnshima-base/
├── index.ts                      # Worker process launcher & auto-restart
├── config.ts                     # Konfigurasi global bot (owner, pairingNumber, thumbnail, prefix)
├── main.ts                       # Inisialisasi Baileys socket (conn) & plugin loader ESM
├── handler.ts                    # Handler pesan & command (struktur mirip bot Kaoruko)
├── package.json                  # Dependensi ESM + TypeScript + baileys@latest
├── tsconfig.json                 # Konfigurasi compiler TypeScript
├── README.md                     # Dokumentasi (Bahasa Indonesia & English) + 5 Example Button
├── types/
│   └── global.d.ts               # Deklarasi tipe global TypeScript
├── lib/
│   ├── simple.ts                 # Wrapper socket conn, smsg, serialize, sendButtons, sendList, dll
│   ├── store.ts                  # In-memory store untuk chat dan kontak
│   ├── database.ts               # Database JSON lokal & initDatabase
│   ├── print.ts                  # Logger pesan terminal
│   └── scraper.ts                # Helper scraper untuk 5 fitur downloader
└── plugins/
    ├── main/
    │   └── menu.ts               # Menu simple (tanpa button) dengan thumbnail
    ├── owner/
    │   ├── eval.ts               # Eval & Exec (>, =>, $, eval, execute, exec, q)
    │   ├── saveplugins.ts        # Simpan/update plugin via reply (.sf / .safeplugins)
    │   └── removeplugins.ts      # Hapus plugin (.df / .removeplugins)
    └── downloader/               # Dibatasi tepat 5 fitur downloader:
        ├── tiktok.ts             # Downloader TikTok (.tt / .tiktok)
        ├── instagram.ts          # Downloader Instagram (.ig / .instagram)
        ├── facebook.ts           # Downloader Facebook (.fb / .facebook)
        ├── ytmp3.ts              # Downloader YouTube Audio (.ytmp3 / .yta)
        └── ytmp4.ts              # Downloader YouTube Video (.ytmp4 / .ytv)
```

---

## Cara Penggunaan (Bahasa Indonesia)

### 1. Persyaratan Sistem
- Node.js versi 20 atau lebih baru
- `yt-dlp` dan `ffmpeg` terpasang di sistem (dibutuhkan untuk `ytmp3` dan `ytmp4`)

### 2. Instalasi
```bash
cd zynnshima-base
npm install
```

### 3. Konfigurasi
Buka file `config.ts`, lalu sesuaikan bagian berikut:
- `global.owner`: Isi dengan nomor WhatsApp owner (format internasional tanpa `+`, contoh `6281234567890`).
- `global.pairingNumber`: Isi dengan nomor WhatsApp bot jika ingin login menggunakan Pairing Code. Jika dibiarkan placeholder (`628xxxxxxxxxx`), bot otomatis menampilkan QR Code di terminal.
- `global.namebot`: Nama bot.
- `global.thumbnail`: URL thumbnail menu.

### 4. Menjalankan Bot
```bash
# Menjalankan bot dengan worker auto-restart (disarankan)
npm start

# Atau menjalankan main.ts langsung tanpa worker
npm run dev

# Cek error TypeScript
npm run typecheck
```

### 5. Daftar Command Bawaan
- **Main**:
  - `.menu` / `.help` : Menampilkan menu sederhana dengan thumbnail (tanpa button)
  - `.menu <kategori>` : Menampilkan command berdasarkan kategori tertentu
- **Owner**:
  - `.>` / `.=>` / `.eval` / `.execute` : Menjalankan kode JavaScript/TypeScript secara langsung
  - `.$` / `.exec` : Menjalankan perintah shell terminal
  - `.q` / `.ambilq` : Inspect objek pesan yang di-reply
  - `.safeplugins <path>` / `.saveplugins <path>` / `.sf <path>` : Menyimpan teks/file plugin dari pesan reply
  - `.removeplugins <nama>` / `.delplugins <nama>` / `.df <nama>` : Menghapus file plugin
- **Downloader (5 Fitur)**:
  - `.tiktok <url>` / `.tt <url>`
  - `.ig <url>` / `.instagram <url>`
  - `.fb <url>` / `.facebook <url>`
  - `.ytmp3 <url>` / `.yta <url>`
  - `.ytmp4 <url>` / `.ytv <url>`

### 6. Format Penulisan Plugin Baru (ESM TypeScript)
```ts
/*
 Base : ZynnShima
 Type : Plugins ESM
 Bahasa : TypeScript

BASE FREE JANGAN DIJUAL BELIKAN!!
*/

const handler = async (m: any, { conn, text, usedPrefix, command }: any) => {
	if (!text) return conn.reply(m.chat, `Contoh: ${usedPrefix + command} halo`, m)
	await conn.reply(m.chat, `Pesan kamu: ${text}`, m)
}

handler.help = ['contoh <teks>']
handler.tags = ['main']
handler.command = /^(contoh)$/i
handler.owner = false
handler.limit = false

export default handler
```

---

## Usage Guide (English)

### 1. System Requirements
- Node.js v20 or higher
- `yt-dlp` and `ffmpeg` installed on your system (required for `ytmp3` and `ytmp4`)

### 2. Installation
```bash
cd zynnshima-base
npm install
```

### 3. Configuration
Edit `config.ts` and configure:
- `global.owner`: Set your WhatsApp owner number (international format without `+`, e.g. `6281234567890`).
- `global.pairingNumber`: Set your bot phone number for Pairing Code login. Leave as `628xxxxxxxxxx` if you want to scan the terminal QR Code instead.
- `global.namebot`: Your bot display name.
- `global.thumbnail`: Menu thumbnail URL.

### 4. Running the Bot
```bash
# Start with worker supervisor (recommended)
npm start

# Or run main.ts directly
npm run dev

# Run TypeScript type checking
npm run typecheck
```

### 5. Built-in Commands
- **Main**: `.menu`, `.help`, `.menu <category>`
- **Owner**: `.>`, `.=>`, `.eval`, `.execute`, `.$`, `.exec`, `.q`, `.safeplugins`, `.saveplugins`, `.sf`, `.removeplugins`, `.delplugins`, `.df`
- **Downloader (Limited to 5)**: `.tiktok`, `.ig`, `.fb`, `.ytmp3`, `.ytmp4`

---

## 5 Example Penggunaan Button / 5 Button Usage Examples

Walaupun menu bawaan dibuat sederhana tanpa button, base `lib/simple.ts` sudah mendukung pengiriman pesan interaktif/button melalui `conn.sendButtons`, `conn.sendList`, `conn.sendMessage`, maupun class `Button`. Berikut 5 contoh penggunaannya di dalam plugin:

Although the default menu is kept simple without buttons, `lib/simple.ts` provides built-in support for interactive buttons via `conn.sendButtons`, `conn.sendList`, `conn.sendMessage`, and the `Button` builder class. Below are 5 examples you can use inside plugins:

### Example 1: Quick Reply Button (`quick_reply`)
Mengirim tombol balas cepat yang langsung memicu command bot saat ditekan.
Sends quick reply buttons that trigger bot commands when tapped.

```ts
await conn.sendButtons(
	m.chat,
	{
		title: 'Quick Reply',
		text: 'Silakan pilih salah satu aksi di bawah ini.',
		footer: 'ZynnShima Bot',
		buttons: [
			{ displayText: 'Tampilkan Menu', id: '.menu' },
			{ displayText: 'Menu Downloader', id: '.menu downloader' },
		],
	},
	{ quoted: m }
)
```

### Example 2: CTA URL Button (`cta_url`)
Mengirim tombol tautan eksternal (membuka browser/link ketika ditekan).
Sends a Call-To-Action URL button that opens a web link when tapped.

```ts
await conn.sendButtons(
	m.chat,
	{
		title: 'Official Links',
		text: 'Klik tombol di bawah untuk membuka tautan.',
		footer: 'ZynnShima Bot',
		buttons: [
			{
				displayText: 'Buka GitHub',
				url: 'https://github.com',
			},
			{
				displayText: 'Lihat Thumbnail',
				url: global.thumbnail,
			},
		],
	},
	{ quoted: m }
)
```

### Example 3: CTA Copy Code Button (`cta_copy`)
Mengirim tombol untuk menyalin teks atau kode ke clipboard pengguna.
Sends a copy button so the user can copy a code or string in one tap.

```ts
await conn.sendButtons(
	m.chat,
	{
		title: 'Salin Kode',
		text: 'Tekan tombol di bawah untuk menyalin command contoh.',
		footer: 'ZynnShima Bot',
		buttons: [
			{
				displayText: 'Salin Command TikTok',
				copyCode: '.tiktok https://vt.tiktok.com/xxxxxx/',
			},
		],
	},
	{ quoted: m }
)
```

### Example 4: Single Select / List Menu Button (`single_select`)
Mengirim tombol daftar pilihan (list menu) dengan section dan rows.
Sends an interactive list picker button with sections and selectable rows.

```ts
await conn.sendList(
	m.chat,
	{
		title: 'Daftar Downloader',
		text: 'Pilih layanan downloader yang ingin digunakan.',
		footer: 'ZynnShima Bot',
		buttonText: 'Pilih Fitur',
		sections: [
			{
				title: 'Downloader Tersedia (5 Fitur)',
				rows: [
					{ title: 'TikTok', description: 'Unduh video atau foto slide TikTok', id: '.tiktok' },
					{ title: 'Instagram', description: 'Unduh reels atau postingan Instagram', id: '.ig' },
					{ title: 'Facebook', description: 'Unduh video Facebook', id: '.fb' },
					{ title: 'YouTube MP3', description: 'Unduh audio dari YouTube', id: '.ytmp3' },
					{ title: 'YouTube MP4', description: 'Unduh video dari YouTube', id: '.ytmp4' },
				],
			},
		],
	},
	{ quoted: m }
)
```

### Example 5: Button Builder + Media & Mixed Buttons (`Button` Class)
Menggunakan class `Button` dari `lib/simple.ts` untuk menggabungkan gambar header, quick reply, copy, URL, dan call button sekaligus.
Uses the `Button` builder class from `lib/simple.ts` to combine a media header with quick reply, URL, copy, and call buttons.

```ts
import { Button } from '../../lib/simple.ts'
import { prepareWAMessageMedia } from 'baileys'

const media = await prepareWAMessageMedia(
	{ image: { url: global.thumbnail } },
	{ upload: conn.waUploadToServer }
)

await new Button(conn)
	.setTitle('ZynnShima Interactive')
	.setSubtitle('TypeScript ESM Base')
	.setBody('Contoh gabungan beberapa tipe button dalam satu pesan.')
	.setFooter('Credit: ZynnShima')
	.setMedia({ imageMessage: media.imageMessage })
	.addReply('Menu Utama', '.menu')
	.addCopy('Salin Prefix', '.')
	.addUrl('Kunjungi Link', 'https://github.com')
	.addCall('Hubungi Owner', '6281234567890')
	.send(m.chat, { quoted: m })
```

---

## License & Notice

Base script ini dibuat oleh **Zynn Shima** dan dibagikan secara gratis.
**BASE FREE JANGAN DIJUAL BELIKAN!!**
