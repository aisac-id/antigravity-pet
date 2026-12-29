// Teman Pet — proses utama: membaca keadaan dari ~/.teman-pet/sesi (ditulis hook, lihat jembatan/), menampilkan satu jendela
// tembus pandang per pet, dan menu klik kanan. Tidak ada jaringan: semua berkas lokal.
import { WARNA_BAJU, POSE } from "./pilihan.js";
import { app, BrowserWindow, ipcMain, Menu, nativeImage, net, protocol, screen, session, shell, Tray } from "electron";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { AGEN, bacaJson, DATA, perAgen, semuaSesi, tulisJson } from "../jembatan/sesi.mjs";
import { lepas, pasang, salinKait, semuaStatus } from "../jembatan/pasang.mjs";
import { cariStudio, daftarKostum, daftarTokoh } from "../alat/studio.mjs";

const SINI = path.dirname(fileURLToPath(import.meta.url)), SETELAN = path.join(DATA, "setelan.json");
const UKURAN = { "Kecil": 330, "Sedang": 420, "Besar": 540 };
const WARNA = { claude: "#d97757", codex: "#12a57f", gemini: "#6d7dff", cursor: "#7a7790", antigravity: "#3f8cff" };
const MAKS_PET = 3;

protocol.registerSchemesAsPrivileged([{ scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
app.commandLine.appendSwitch("disable-renderer-backgrounding");
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");
app.commandLine.appendSwitch("proxy-server", "127.0.0.1:9");   // alamat mati: Electron sendiri pun tak bisa keluar (mis. mengunduh kamus ejaan di profil baru)
if (!app.requestSingleInstanceLock()) app.quit();

let setelan = { ukuran: 420, chibi: true, balon: true, bunyi: true, atas: true, banyak: true, tokoh: {}, kostum: {}, warna: {}, pose: {}, intip: false, letak: {}, ...bacaJson(SETELAN, {}) };
const simpan = () => tulisJson(SETELAN, setelan);
let tokoh = [], lemari = { tanpa: new Set(), kepala: {}, isi: [] };
const studio = cariStudio();
const muatTokoh = () => { tokoh = studio ? daftarTokoh(studio) : []; if (studio) lemari = daftarKostum(studio, tokoh); };
const cariTokoh = (id) => tokoh.find((t) => t.id === id);
const kostumDipakai = (id) => (lemari.tanpa.has(id) || setelan.kostum[id] === id ? undefined : lemari.isi.find((k) => k.dari === setelan.kostum[id]));

/** Baris lemari untuk baju yang sedang dipakai: kostum pilihan, atau baju aslinya bila ada di lemari. */
const bajuDipakai = (id) => kostumDipakai(id) || lemari.isi.find((k) => k.dari === id);

// ---------- tokoh otomatis: mengikuti model, lalu aplikasinya ----------
const POLA = [[/claude|opus|sonnet|haiku|fable/, "ai-claude"], [/gemini|gemma/, "ai-gemini"], [/gpt|codex|^o\d/, "ai-gpt"], [/grok/, "ai-grok"], [/deepseek/, "ai-deepseek"],
  [/kimi|moonshot/, "ai-kimi"], [/glm|zhipu/, "ai-glm"], [/llama/, "ai-llama"], [/mistral|codestral|devstral/, "ai-mistral"], [/minimax/, "ai-minimax"], [/mimo/, "ai-mimo"],
  [/hunyuan/, "ai-hunyuan"], [/seed|doubao/, "ai-seed"]];
const BAWAAN = { claude: "ai-claude", codex: "ai-gpt", gemini: "ai-gemini", antigravity: "ai-gemini", cursor: "langcore" };
function tokohUntuk(agen, model) {
  const pilih = cariTokoh(setelan.tokoh[agen]) || cariTokoh(setelan.tokoh.semua);
  if (pilih) return pilih;
  const m = String(model || "").toLowerCase(), id = POLA.find(([re]) => re.test(m))?.[1];
  return cariTokoh(id) || cariTokoh(BAWAAN[agen]) || cariTokoh("langcore") || tokoh[0];
}

// ---------- jendela ----------
const pet = [];   // pet[0] selalu ada; berikutnya hanya selama aplikasi lain ikut bekerja
const kirim = (p, kanal, isi) => { if (!p.w.isDestroyed() && p.mulai) p.w.webContents.send(kanal, isi); };
const ukuranJendela = () => ({ width: Math.round(setelan.ukuran * 0.94), height: setelan.ukuran });
/** Pet utama: letak tersimpan bila masih di dalam salah satu layar, selain itu sudut kanan bawah. Pet tambahan berjajar di
 *  sebelah pet utama, di sisi yang ruangnya cukup. */
function letak(i) {
  const { width, height } = ukuranJendela(), s = setelan.letak[i];
  if (s && screen.getAllDisplays().some(({ workArea: a }) => s.x + width / 2 > a.x && s.x + width / 2 < a.x + a.width && s.y + height / 2 > a.y && s.y + height / 2 < a.y + a.height)) return s;
  if (!i) { const a = screen.getPrimaryDisplay().workArea; return { x: a.x + a.width - width, y: a.y + a.height - height }; }
  const b = pet[0].w.getBounds(), a = screen.getDisplayMatching(b).workArea, langkah = (width - 20) * i;
  return { x: b.x - langkah >= a.x ? b.x - langkah : b.x + langkah, y: b.y };
}
function buat(agen) {
  const i = pet.length, w = new BrowserWindow({ ...ukuranJendela(), ...letak(i), show: false, frame: false, transparent: true, resizable: false, hasShadow: false, skipTaskbar: true,
    focusable: false, fullscreenable: false, maximizable: false, minimizable: false, title: "Teman Pet",
    webPreferences: { preload: path.join(SINI, "preload.cjs"), backgroundThrottling: false, spellcheck: false } });
  const p = { w, agen, tokoh: null, pakaian: "", mulai: false, seret: null, tembus: true, kunci: "", diamDi: 0 };
  w.setIgnoreMouseEvents(true);
  if (setelan.atas) w.setAlwaysOnTop(true, "screen-saver");
  w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  w.webContents.on("will-navigate", (e) => e.preventDefault());
  w.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  w.on("closed", () => { const n = pet.indexOf(p); if (n >= 0) pet.splice(n, 1); });
  w.loadURL("app://pet/app/pet.html");
  pet.push(p);
  return p;
}
const milik = (e) => pet.find((p) => !p.w.isDestroyed() && p.w.webContents === e.sender);
const aturan = () => ({ ukuran: setelan.ukuran, chibi: setelan.chibi, balon: setelan.balon, kalimat: bacaJson(path.join(DATA, "kalimat.json"), {}) });
function pasangTokoh(p, model) {
  const t = tokohUntuk(p.agen, model);
  if (!t) return;
  const k = kostumDipakai(t.id), baju = bajuDipakai(t.id), warna = baju && !baju.warnaTetap && WARNA_BAJU[setelan.warna[t.id]]?.[1], kunci = `${t.id}+${k?.dari || ""}+${warna || ""}+${setelan.intip}`;
  if (p.pakaian === kunci) return;
  p.tokoh = t.id; p.pakaian = kunci;
  const url = (id) => `app://pet/paket/${id}/rig.json`;
  kirim(p, "karakter", { id: t.id, url: url(t.id), render: t.render, intip: setelan.intip, pose: setelan.pose[t.id] || "", warna, utama: baju?.utama, krem: baju?.krem, kecuali: baju?.kecuali, lengan: baju?.lengan, ...(k ? { kostum: { ...k, id: k.dari, url: url(k.dari), rapikanKepala: lemari.kepala[t.id] } } : {}) });
}

ipcMain.on("mulai", (e) => { const p = milik(e); if (!p) return; p.mulai = true; p.tokoh = null; p.pakaian = ""; p.kunci = ""; kirim(p, "atur", aturan()); segarkan(); });
ipcMain.on("siap", (e) => { const p = milik(e); if (p && !p.w.isVisible()) p.w.showInactive(); });
ipcMain.on("tembus", (e, ya) => { const p = milik(e); if (p) { p.tembus = ya; p.w.setIgnoreMouseEvents(!!ya); } });
ipcMain.on("galat", (e, t) => console.error("[pet]", String(t).slice(0, 300)));
ipcMain.on("seret", (e, ya) => {
  const p = milik(e);
  if (!p) return;
  if (ya) { const c = screen.getCursorScreenPoint(), [x, y] = p.w.getPosition(); p.seret = { dx: x - c.x, dy: y - c.y }; return; }
  p.seret = null;
  const [x, y] = p.w.getPosition();
  setelan.letak[pet.indexOf(p)] = { x, y };
  simpan();
});
ipcMain.on("menu", (e) => { const p = milik(e); if (p) Menu.buildFromTemplate(menu(p)).popup({ window: p.w }); });

// ---------- keadaan AI → pet ----------
let lalu = {}, tersambung = false;
const cekSambungan = () => { tersambung = Object.values(semuaStatus()).includes("terpasang"); if (tersambung) salinKait(); };
const KERJA = new Set(["pikir", "baca", "cari", "tulis", "terminal", "jelajah", "tim", "rapikan", "galat", "tunggu"]);
/** Pet utama mengikuti yang paling perlu dilihat; aplikasi lain yang sedang bekerja mendapat pet sendiri. */
function segarkan() {
  if (!pet.length) return;
  const kini = Date.now(), semua = perAgen(semuaSesi({ kini }), kini), dari = Object.fromEntries(semua.map((s) => [s.agen, s]));
  for (const s of semua) {
    if (setelan.bunyi && lalu[s.agen] && lalu[s.agen] !== s.keadaan) {
      const b = { tunggu: "tunggu", selesai: "selesai", bangga: "selesai", mogok: "galat", lelah: "galat" }[s.keadaan];
      const p = pet.find((x) => x.agen === s.agen) || pet[0];
      if (b) kirim(p, "bunyi", b);
    }
    lalu[s.agen] = s.keadaan;
  }
  const aktif = semua.filter((s) => s.nilai > 0), punya = new Set(pet.map((p) => p.agen)), utama = pet[0];
  const sedang = (id) => (dari[id]?.nilai || 0) > 0;
  if (!setelan.banyak) { if (aktif[0] && (!sedang(utama.agen) || aktif[0].nilai >= 4 && aktif[0].nilai > dari[utama.agen].nilai)) utama.agen = aktif[0].agen; }
  else for (const s of aktif) {
    if (punya.has(s.agen)) continue;
    if (!sedang(utama.agen)) { punya.delete(utama.agen); utama.agen = s.agen; } else if (KERJA.has(s.keadaan) && pet.length < MAKS_PET) buat(s.agen); else continue;
    punya.add(s.agen);
  }
  utama.agen ||= semua[0]?.agen || "";
  for (const p of [...pet]) {
    const s = dari[p.agen];
    if (sedang(p.agen)) p.diamDi = 0; else p.diamDi ||= kini;
    if (p !== utama && !p.pamit && (kini - p.diamDi > 20000 && p.diamDi || !setelan.banyak)) {
      p.pamit = true; kirim(p, "pamit"); setTimeout(() => { if (!p.w.isDestroyed()) p.w.destroy(); }, 600);
      continue;
    }
    pasangTokoh(p, s?.model);
    const isi = { agen: p.agen, label: AGEN[p.agen] || "", warna: WARNA[p.agen] || "#8b9bff", keadaan: s?.keadaan || "santai", model: s?.model || "",
      giliranDi: s?.kerja ? s.giliranDi : null, langkah: s?.langkah || 0, hasil: s?.hasil || null, konteks: s?.konteks || null, kuota: s?.kuota || null, sibuk: s?.sibuk || 0, ajakan: !tersambung && !semua.length };
    const kunci = JSON.stringify(isi);
    if (kunci !== p.kunci) { p.kunci = kunci; kirim(p, "info", isi); }
  }
}

/** Kursor: dikirim ke pet bila di dekatnya; saat diseret, jendelanya mengikuti kursor. */
let kursorLalu = "";
function pantauKursor() {
  const c = screen.getCursorScreenPoint(), k = `${c.x},${c.y}`;
  for (const p of pet) {
    if (p.w.isDestroyed()) continue;
    if (p.seret) p.w.setBounds({ x: c.x + p.seret.dx, y: c.y + p.seret.dy, ...ukuranJendela() });
    if (k === kursorLalu && !p.seret) continue;
    const b = p.w.getBounds();
    if (Math.abs(c.x - b.x - b.width / 2) < b.width / 2 + 400 && Math.abs(c.y - b.y - b.height / 2) < b.height / 2 + 400) kirim(p, "kursor", { x: c.x - b.x, y: c.y - b.y });
  }
  kursorLalu = k;
}

// ---------- menu ----------
function ganti(nama, nilai, sesudah) {
  setelan[nama] = nilai; simpan();
  for (const p of pet) kirim(p, "atur", aturan());
  sesudah?.();
}
function muatUlang() { muatTokoh(); for (const p of pet) { p.pakaian = ""; } segarkan(); }
function pilihTokoh(agen, id) {
  if (id) setelan.tokoh[agen] = id; else delete setelan.tokoh[agen];
  simpan(); segarkan();
}
function menuTokoh(agen) {
  const dipilih = cariTokoh(setelan.tokoh[agen])?.id, kelompok = new Map();
  for (const t of tokoh) { if (!kelompok.has(t.kelompok)) kelompok.set(t.kelompok, []); kelompok.get(t.kelompok).push(t); }
  const butir = (t) => ({ label: t.label, type: "radio", checked: t.id === dipilih, click: () => pilihTokoh(agen, t.id) });
  return [{ label: agen === "semua" ? "Otomatis (ikut model AI-nya)" : "Ikut pilihan umum", type: "radio", checked: !dipilih, click: () => pilihTokoh(agen, null) }, { type: "separator" },
    ...[...kelompok].sort(([a], [b]) => (a === "Lainnya") - (b === "Lainnya") || a.localeCompare(b)).map(([n, l]) => ({ label: `${n} (${l.length})`, submenu: l.map(butir) }))];
}
function pilihKostum(id, dari) {
  if (dari) setelan.kostum[id] = dari; else delete setelan.kostum[id];
  simpan(); segarkan();
}
function menuKostum(id) {
  const kini = kostumDipakai(id)?.dari, jenis = new Map();
  for (const k of lemari.isi) { if (k.dari === id) continue; const j = k.jenis || "Lainnya"; if (!jenis.has(j)) jenis.set(j, []); jenis.get(j).push(k); }
  const butir = (label, dari) => ({ label, type: "radio", checked: kini === dari, click: () => pilihKostum(id, dari) });
  return [butir("Baju aslinya", undefined), { type: "separator" }, ...[...jenis].map(([n, l]) => ({ label: `${n} (${l.length})`, submenu: l.map((k) => butir(`${k.label || k.dari}${k.lengan ? " ✋" : ""}`, k.dari)) }))];
}
function pilih(nama, id, nilai) {
  if (nilai) setelan[nama][id] = nilai; else delete setelan[nama][id];
  simpan();
  for (const p of pet) if (p.tokoh === id && nama === "pose") kirim(p, "pose", nilai || "");
  segarkan();
}
const radio = (nama, id) => (label, nilai) => ({ label, type: "radio", checked: (setelan[nama][id] || undefined) === nilai, click: () => pilih(nama, id, nilai) });
function menuWarna(id) {
  const butir = radio("warna", id);
  return [butir("Warna aslinya", undefined), { type: "separator" }, ...Object.entries(WARNA_BAJU).map(([n, [label]]) => butir(label, n))];
}
function menuPose(id) {
  const butir = radio("pose", id), bebas = bajuDipakai(id)?.lengan;
  return [...(bebas ? [butir("Otomatis (ikut keadaan)", undefined), butir("Pose asli bajunya", "diam"), { type: "separator" }, ...Object.entries(POSE).map(([n, label]) => butir(label, n))]
    : [{ label: "Pose tangan: pilih kostum bertanda ✋", enabled: false }]),
    { type: "separator" }, { label: "Mengintip dari bawah", type: "checkbox", checked: setelan.intip, click: () => { setelan.intip = !setelan.intip; simpan(); segarkan(); } }];
}
function menuKait() {
  const st = semuaStatus();
  return Object.entries(AGEN).map(([id, label]) => {
    const ada = st[id] === "terpasang", rusak = st[id].startsWith("tak terbaca");
    return { label: `${label}${st[id] === "tidak ada" ? " (tidak ada di komputer ini)" : rusak ? " (setelannya tidak terbaca)" : ""}`, type: "checkbox", checked: ada, enabled: st[id] !== "tidak ada" && !rusak,
      click: () => { try { const pesan = ada ? lepas(id) && null : pasang(id); kabar(ada ? `${label}: dilepas.` : `${label}: tersambung.${pesan ? ` ${pesan}` : ""}`); } catch (e) { kabar(`${label} tidak diubah: ${e.message}`); } cekSambungan(); } };
  });
}
function kabar(isi) { baki?.displayBalloon?.({ title: "Teman Pet", content: isi, iconType: "info" }); console.log(isi); }
function menu(p) {
  const agen = p?.agen, centang = (label, nama, sesudah) => ({ label, type: "checkbox", checked: setelan[nama], click: () => ganti(nama, !setelan[nama], sesudah) });
  return [
    { label: "Tokoh", submenu: menuTokoh("semua") },
    ...(agen ? [{ label: `Tokoh khusus ${AGEN[agen]}`, submenu: menuTokoh(agen) }] : []),
    ...(p?.tokoh && lemari.isi.length && !lemari.tanpa.has(p.tokoh) ? [{ label: "Kostum", submenu: menuKostum(p.tokoh) }] : []),
    ...(p?.tokoh && bajuDipakai(p.tokoh) && !bajuDipakai(p.tokoh).warnaTetap ? [{ label: "Warna baju", submenu: menuWarna(p.tokoh) }] : []),
    ...(p?.tokoh ? [{ label: "Pose", submenu: menuPose(p.tokoh) }] : []),
    { label: "Ukuran", submenu: Object.entries(UKURAN).map(([label, u]) => ({ label, type: "radio", checked: setelan.ukuran === u, click: () => { setelan.letak = {}; ganti("ukuran", u, ukurUlang); } })) },
    centang("Gaya chibi", "chibi", muatUlang),
    { type: "separator" },
    centang("Balon kata", "balon"), centang("Bunyi selesai & minta izin", "bunyi"), centang("Satu pet per aplikasi AI", "banyak"),
    centang("Selalu di atas", "atas", () => pet.forEach((x) => x.w.setAlwaysOnTop(setelan.atas, "screen-saver"))),
    { type: "separator" },
    { label: "Sambungkan ke", submenu: menuKait() },
    { label: "Coba semua gaya", click: peragaan },
    { label: "Muat ulang tokoh dari studio", click: muatUlang },
    { label: "Buka folder data", click: () => { mkdirSync(DATA, { recursive: true }); shell.openPath(DATA); } },
    { type: "separator" },
    { label: "Keluar", click: () => app.quit() },
  ];
}
function ukurUlang() {
  pet.forEach((p, i) => { p.w.setBounds({ ...letak(i), ...ukuranJendela() }); p.mulai = false; p.w.webContents.reload(); });
}
/** Memperagakan tiap gaya 4 detik di pet utama. */
let peraga = null;
function peragaan() {
  clearInterval(peraga);
  const urut = ["sapa", "pikir", "baca", "cari", "tulis", "terminal", "jelajah", "tim", "tunggu", "rapikan", "galat", "bangga", "lelah"];
  const maju = () => {
    const n = urut.shift(), p = pet[0];
    if (!n || !p) { clearInterval(peraga); peraga = null; if (p) p.kunci = ""; return; }
    kirim(p, "info", { agen: p.agen || "claude", label: "Peragaan", warna: WARNA[p.agen] || "#8b9bff", keadaan: n, giliranDi: Date.now(), hasil: { ms: 95000, langkah: 12, besar: true }, langkah: 0,
      konteks: { persen: 42, terpakai: 84000, batas: 200000 }, sibuk: 1 });
  };
  peraga = setInterval(maju, 4000);
  maju();
}

let baki = null;
function pasangBaki() {
  const gambar = tokohUntuk("", "")?.folder, avatar = gambar && path.join(gambar, "avatar.png");
  let ikon = avatar && existsSync(avatar) ? nativeImage.createFromPath(avatar) : nativeImage.createEmpty();
  if (!ikon.isEmpty()) ikon = ikon.resize({ width: 32, height: 32 });
  baki = new Tray(ikon);
  baki.setToolTip("Teman Pet");
  const buka = () => baki.popUpContextMenu(Menu.buildFromTemplate(menu(pet[0])));
  baki.on("click", buka); baki.on("right-click", buka);
}

app.on("window-all-closed", () => app.quit());
app.on("second-instance", () => pet.forEach((p) => p.w.showInactive()));
app.whenReady().then(() => {
  session.defaultSession.setSpellCheckerEnabled(false);   // kalau tidak, Electron mengunduh kamus dari internet
  protocol.handle("app", (req) => {
    const jalur = decodeURIComponent(new URL(req.url).pathname), [, id, isi] = /^\/paket\/([\w-]+)\/(.+)$/.exec(jalur) || [];
    const [dasar, sisa] = id ? [cariTokoh(id)?.folder, isi] : [SINI, jalur.replace(/^\/app\//, "")];
    const f = dasar && path.normalize(path.join(dasar, sisa));
    if (!f?.startsWith(dasar + path.sep) || !existsSync(f)) return new Response("tidak ada", { status: 404 });
    return net.fetch(pathToFileURL(f).toString());
  });
  muatTokoh();
  if (!tokoh.length) { console.error("Belum ada tokoh: folder studio LangCore tidak ditemukan (atur TEMAN_STUDIO)."); app.exit(1); return; }
  try { cekSambungan(); } catch (e) { console.error("[kait]", e.message); }
  buat("");
  pasangBaki();
  setInterval(() => { if (!peraga) segarkan(); }, 350);
  setInterval(pantauKursor, 33);
});
