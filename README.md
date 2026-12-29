# Teman Pet

![Empat pet bekerja bersama Claude Code, Codex, Antigravity, dan Cursor: menulis kode, menunggu izin, lalu merayakan selesainya](gambar/teman-pet.webp)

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

<table>
  <tr>
    <td align="center" valign="top" width="25%"><img src="gambar/pikir.webp" alt="Berpikir: awan pikiran"><br><b>Berpikir</b><br>awan pikiran</td>
    <td align="center" valign="top" width="25%"><img src="gambar/baca.webp" alt="Membaca: buku terbuka"><br><b>Membaca</b><br>buku terbuka</td>
    <td align="center" valign="top" width="25%"><img src="gambar/cari.webp" alt="Mencari: kaca pembesar yang benar-benar memperbesar"><br><b>Mencari</b><br>kaca pembesar yang benar-benar memperbesar</td>
    <td align="center" valign="top" width="25%"><img src="gambar/tulis.webp" alt="Menulis kode: laptop melayang"><br><b>Menulis kode</b><br>laptop melayang</td>
  </tr>
  <tr>
    <td align="center" valign="top" width="25%"><img src="gambar/terminal.webp" alt="Menjalankan perintah: jendela terminal"><br><b>Menjalankan perintah</b><br>jendela terminal</td>
    <td align="center" valign="top" width="25%"><img src="gambar/tunggu.webp" alt="Menunggu izinmu: melompat, tanda seru, bunyi pendek"><br><b>Menunggu izinmu</b><br>melompat, tanda seru, bunyi pendek</td>
    <td align="center" valign="top" width="25%"><img src="gambar/galat.webp" alt="Ada yang gagal: kaget, tanda silang"><br><b>Ada yang gagal</b><br>kaget, tanda silang</td>
    <td align="center" valign="top" width="25%"><img src="gambar/bangga.webp" alt="Selesai: konfeti; kerja lama dapat piala"><br><b>Selesai</b><br>konfeti; kerja lama dapat piala</td>
  </tr>
</table>

Selain itu ada bola dunia untuk internet & alat MCP, tiga robot kecil saat dibantu agen lain, kardus saat merapikan konteks, dan baterai
kosong saat kuota habis. Kalau tidak ada kerja, ia ngopi, bersenandung, melihat-lihat, lalu tertidur.

- Kepala diklik atau digosok kursor: senang. Badan diklik: ditegur. Diseret: berayun.
- Papan nama menampilkan aplikasi, keadaan, lama giliran, dan cincin isi konteks. Arahkan kursor ke sana untuk rinciannya.
- Klik kanan: tokoh (umum atau khusus per aplikasi), ukuran, gaya chibi, balon kata, bunyi, dan **Coba semua gaya**.
- Tokoh "Otomatis" mengikuti model yang dipakai. Semua tokoh di folder studio muncul di menu tanpa didaftarkan.
- Kalimat sendiri: `~/.teman-pet/kalimat.json`, misalnya `{ "selesai": ["Beres, bos!"] }`. Kuncinya ada di `app/kalimat.js`.

### Ganti kostum

Klik kanan pet-nya, lalu **Kostum**. Baju dari satu tokoh bisa dipakai tokoh lain tanpa membuat gambar baru: kepala, rambut, dan ekspresinya
tetap, badannya yang diganti. Pilihannya diingat per tokoh, dan **Baju aslinya** mengembalikannya.

### Ganti warna baju & pose

- **Warna baju:** 12 warna. Yang berganti hanya kain utamanya; kulit, garis, dan hiasannya tetap.
- **Pose:** dadah, hore, merentangkan tangan, tangan di pinggang, atau di belakang. Bawaannya **Otomatis**: melambai saat menunggu izinmu,
  angkat tangan saat selesai, berkacak pinggang saat ditegur. Pose tangan hanya ada di kostum bertanda ✋, yaitu yang lengannya tergantung bebas.
- **Mengintip dari bawah:** tinggal kepala dan bahunya yang kelihatan. Tokoh yang berbaring tidak ikut.

Semuanya dihitung dari gambar yang sudah ada saat tokohnya dimuat. Berkas di studio tidak diubah.

### Menambah kostum sendiri

Daftarnya dibaca dari `src/characters/kostum.json` di folder studio, satu baris per baju:

```json
{ "dari": "nama-folder-tokoh", "label": "Mantel putih", "jenis": "Gaun", "leher": [432, 361], "bahu": 290, "miring": -8,
  "lengan": { "R": [[345, 385], [300, 530], [262, 705]], "L": [[518, 385], [562, 530], [602, 705]] }, "utama": "#f2f1f5" }
```

| Isian | Arti (letak dalam piksel gambar tokoh itu) |
| --- | --- |
| `leher`, `bahu` | titik pangkal leher dan lebar bahu; wajib |
| `miring` | derajat kepala mengikuti pose bajunya |
| `lengan` | titik bahu, siku, ujung tangan; `R` = tangan kanan tokoh. Tanpa ini tidak ada pose tangan. `buang` (opsional): daerah gambar lengan yang sebenarnya milik badan |
| `utama` | warna kain yang diganti menu Warna baju. Tanpa ini dicari sendiri |
| `krem` | `true` bila kainnya sewarna kulit |
| `kecuali` | daerah (daftar titik) yang tidak ikut diwarnai, misalnya tangan atau barang yang dipegang |
| `warnaTetap` | `true` bila warnanya tidak boleh diganti |

Tokoh yang kepalanya menyatu dengan badan ditulis di `tanpa`. Tanpa berkas ini, menu Kostum dan Warna baju tidak muncul.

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

Mesin gambar `banana-live2d-player` beserta tambalan studio berlisensi AGPL-3.0 dan tidak disertakan. Paket tokoh juga tidak disertakan:
masing-masing mengikuti lisensi pembuatnya.

### Tokoh di gambar README ini

- **Rara** adalah tokoh asli buatan [aisac-id](https://github.com/aisac-id).
- **Claude, Gemini, GPT, Kimi, GLM, Grok, dan MiniMax** versi gadis anime adalah karya **ZipZipPipe**
  ([Pixiv](https://www.pixiv.net/users/18604994), [gambar aslinya](https://www.pixiv.net/artworks/148186519)). Di sini tampil dalam bentuk chibi.
  Pembuatnya mengizinkan gambarnya dibagikan dan dikreasikan ulang untuk pemakaian pribadi dan nonkomersial dengan menyebut namanya. Pemakaian
  komersial harus seizin pembuatnya.

Nama produk adalah merek pemiliknya masing-masing. Tokoh-tokoh ini karya penggemar, bukan maskot resmi, dan proyek ini tidak berafiliasi dengan
perusahaan mana pun.
