# Teman Pet

Pet kecil yang melayang di layar dan meniru apa yang sedang dikerjakan AI coding-mu. AI-nya berpikir, ia ikut berpikir. AI-nya
menulis kode, ia membuka laptop. AI-nya butuh izinmu, ia melompat-lompat memanggilmu.

Bukan hanya untuk Antigravity. Satu pet memahami **Claude Code, Codex, Gemini CLI, Cursor, dan Antigravity**. Kalau dua AI bekerja
bersamaan, muncul pet kedua (paling banyak tiga).

## Mulai (Windows)

Yang dibutuhkan:

1. [Node.js](https://nodejs.org) 22.12 atau lebih baru.
2. Folder studio [LangCore Live2D Studio](https://github.com/Misakago/langcore-live2d-studio) yang mesinnya sudah terpasang
   (`npx pnpm@12.8.1 install` di folder itu) dan punya `src/characters/ekspresiGlobal.ts`. Tokoh dan mesin gambarnya dibaca dari
   sana. Dicari di `TEMAN_STUDIO`, lalu folder sebelah bernama `langcore-live2d-studio`, lalu `D:/AI/langcore-live2d-studio`.

Lalu:

1. Klik dua kali `MULAI.bat`.
2. Klik kanan pet-nya, pilih **Sambungkan ke**, lalu centang aplikasi AI yang kamu pakai.
3. Tutup dan buka lagi aplikasi AI itu. Khusus Codex: ketik `/hooks` dan setujui hook `teman-pet`, karena Codex hanya
   menjalankan hook yang sudah disetujui.

Di macOS dan Linux: `npm install` lalu `npm start`.

## Yang bisa dilakukan

| Keadaan | Gayanya |
| --- | --- |
| Berpikir, membaca, mencari | awan pikiran, buku, kaca pembesar yang benar-benar memperbesar wajahnya |
| Menulis kode, terminal | laptop melayang, jendela perintah |
| Internet & alat MCP, dibantu agen lain | bola dunia, tiga robot kecil |
| **Menunggu izinmu** | tanda seru, melompat, bunyi pendek |
| Alat gagal, berhenti karena galat, kuota habis | kaget, menangis, baterai kosong |
| Selesai | konfeti; kerja lama (1 menit atau 8 langkah) dapat piala |
| Tidak ada kerja | ngopi, bersenandung, melihat-lihat, lalu tertidur |

- Kepala diklik atau digosok kursor: senang. Badan diklik: ditegur. Diseret: berayun.
- Papan nama menampilkan aplikasi, keadaan, lama giliran, dan cincin isi konteks. Arahkan kursor ke sana untuk rinciannya.
- Klik kanan: tokoh (umum atau khusus per aplikasi), ukuran, gaya chibi, balon kata, bunyi, dan **Coba semua gaya**.
- Tokoh "Otomatis" mengikuti model yang dipakai. Semua tokoh di folder studio muncul di menu tanpa didaftarkan.
- Kalimat sendiri: `~/.teman-pet/kalimat.json`, misalnya `{ "selesai": ["Beres, bos!"] }`. Kuncinya ada di `app/kalimat.js`.

## Cara kerjanya

```text
aplikasi AI ──hook──▶ jembatan/kait.mjs ──▶ ~/.teman-pet/sesi/*.json ──▶ app/ (jendela pet)
```

*Hook* adalah perintah kecil yang dijalankan aplikasi AI setiap kali sesuatu terjadi. Hook di sini hanya mengamati: tidak mencetak
apa pun dan selalu keluar 0, jadi tidak bisa menghalangi atau mengubah kerja AI-nya.

- **Privasi.** Yang disimpan hanya keadaan, nama model, waktu, dan angka. Isi prompt, argumen alat, hasil alat, dan nama folder
  tidak pernah ditulis. Aplikasinya tidak memakai jaringan.
- **Setelan AI-mu aman.** Sebelum diubah pertama kali, berkasnya disalin ke `<nama>.sebelum-teman-pet`. Hook lain tidak disentuh, dan
  berkas yang tidak bisa dibaca sebagai JSON tidak ditulis sama sekali.
- **Melepas.** Hilangkan centangnya di menu, atau `npm run lepas`. Cek dengan `npm run status`.

| Aplikasi | Yang dipasang | Cincin konteks |
| --- | --- | --- |
| Claude Code | `~/.claude/settings.json` | ada (perkiraan bila versinya belum mengirim angkanya) |
| Codex | `~/.codex/hooks.json` | ada, beserta kuota |
| Gemini CLI | `~/.gemini/settings.json` | belum |
| Cursor | `~/.cursor/hooks.json` | belum |
| Antigravity | `~/.gemini/config/plugins/teman-pet/` | belum |

Aplikasi atau skrip lain bisa ikut memakai pet-nya:

```bash
node ~/.teman-pet/kait/kait.mjs --agen codex --peristiwa PreToolUse --alat Edit --sesi skripku
```

## Batasan yang diketahui

- Diuji dengan peristiwa tiruan yang bentuknya mengikuti dokumentasi dan kode sumber tiap aplikasi, belum dengan kelima aplikasinya
  langsung. Nama kolom Cursor belum bisa dicocokkan dengan dokumentasinya.
- Beberapa pengguna melaporkan hook tidak menyala di versi tertentu [Antigravity IDE](https://discuss.ai.google.dev/t/178288).
- Sesudah izin diberikan, tidak ada sinyal bahwa alatnya mulai jalan, jadi pet tetap "menunggu" sampai alat itu selesai.
- Esc di Claude Code langsung dikenali mulai v2.1.335. Di versi lama pet baru santai sesudah batas waktunya habis (5–20 menit).

## Pengembangan

```bash
npm test
```

`jembatan/` hook, keadaan sesi, pemasang (tanpa dependensi) · `app/` proses utama Electron & tampilan · `src/` tokoh, chibi, properti ·
`alat/` pencari studio & pembundel · `uji/` uji otomatis.

## Kredit

Dibuat oleh [aisac-id](https://github.com/aisac-id), ditulis bersama Claude Code.

Idenya dari [Gemini-chan Antigravity Pet](https://github.com/orangeorcadraws/gemini-chan-antigravity-pet) karya OrangeOrcaDraws. Kode dan
propertinya ditulis ulang, dan tidak ada gambarnya yang dipakai di sini. Pet aslinya memakai 37 video; di sini tokohnya digambar langsung
dari lapisan rig, jadi tokoh apa pun di studio bisa jadi pet.

Mesin gambar `banana-live2d-player` beserta tambalan studio berlisensi AGPL-3.0 dan tidak disertakan. Gambar tokoh juga tidak disertakan:
masing-masing mengikuti lisensi pembuatnya.
