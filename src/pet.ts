// Teman Pet — satu tokoh kecil melayang yang meniru apa yang sedang dikerjakan AI-nya.
// Mesin gambar, fisika & 12 ekspresi diambil dari studio saat dibundel (alat/bangun.mjs); gambar tokohnya dibaca dari
// folder studio di komputer ini lewat app://pet/paket/<id>/… dan tidak pernah ada di repo.
import { Live2DWebGLRenderer, Live2DPhysicsEngine, parseRigManifest, PARAM_DEFINITIONS, EXPRESSION_PRESETS } from "banana-live2d-player";
import { tambahEkspresiGlobal, EKSPRESI_GLOBAL } from "@studio/characters/ekspresiGlobal";
import { pakaiKostum, rapikan } from "./kostum";
import { gantiWarna } from "./warna";
import { tambahPose, lapangkan, pilihPose, namaBagian, POSE_LENGAN } from "./pose";
import { bisaChibi, buatChibi } from "./chibi";
import { PROPERTI } from "./properti";
// @ts-ignore
import { KALIMAT } from "../app/kalimat.js";

declare const pet: any;
type Param = Record<string, number>;
const $ = (id: string) => document.getElementById(id) as any;
const klem = (v: number, a = -1, b = 1) => Math.min(b, Math.max(a, v));
const acak = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

const kanvas = $("kanvas") as HTMLCanvasElement, renderer = new Live2DWebGLRenderer(kanvas), fisika = new Live2DPhysicsEngine();
const OPSI: any = { showMeshWireframe: false, showPivots: false, showBounds: false, backgroundStyle: "transparent", zoom: 1, panX: 0, panY: 0 };
const FISIKA: any = { enabled: true, hairStiffness: 1, hairDamping: 0.72, eyeJellyIntensity: 1.15, clothIntensity: 1.15, earBounce: 1.1,
  bustIntensity: 0, bustSoftness: 1, breathEnabled: true, breathSpeed: 1, breathAmp: 1, autoBlink: true, blinkInterval: 3.4, ledPulse: false };
const DASAR: Param = Object.fromEntries(PARAM_DEFINITIONS.map((d) => [d.id, d.defaultValue]));
const PRESET: Record<string, Param> = Object.fromEntries(EXPRESSION_PRESETS.map((e) => [e.id, e.params as Param]));

// ---------- tiap keadaan: wajah (bergiliran), gerak tubuh, arah mata ----------
type Gaya = { wajah: string[]; gerak: string; mata?: [number, number]; ganti?: number; pose?: string };
const GAYA: Record<string, Gaya> = {
  santai: { wajah: ["default"], gerak: "napas" },
  lihat: { wajah: ["default", "happy"], gerak: "toleh" },
  sapa: { wajah: ["kyaa"], gerak: "goyang", pose: "dadah" },
  pikir: { wajah: ["default", "focused", "datar"], gerak: "miring", mata: [0.7, 0.8], ganti: 5 },
  baca: { wajah: ["default", "focused"], gerak: "tunduk", mata: [0, -0.75], ganti: 7 },
  cari: { wajah: ["focused", "surprised"], gerak: "cari", ganti: 4 },
  tulis: { wajah: ["focused", "smug", "focused"], gerak: "ketik", mata: [0, -0.7], ganti: 6 },
  terminal: { wajah: ["default", "focused"], gerak: "angguk", mata: [0.85, -0.25], ganti: 6 },
  jelajah: { wajah: ["default", "happy"], gerak: "toleh", mata: [0.9, -0.2], ganti: 5 },
  tim: { wajah: ["smug", "happy"], gerak: "goyang", ganti: 5 },
  tunggu: { wajah: ["keringat", "surprised"], gerak: "loncat", ganti: 4, pose: "dadah" },
  rapikan: { wajah: ["focused", "tehe"], gerak: "tunduk", mata: [0, -0.8], ganti: 4 },
  galat: { wajah: ["syok", "pusing"], gerak: "getar", ganti: 2.5 },
  mogok: { wajah: ["nangis"], gerak: "tunduk" },
  lelah: { wajah: ["muram"], gerak: "lunglai", mata: [0, -0.5] },
  selesai: { wajah: ["kyaa", "kucing"], gerak: "loncat", ganti: 3, pose: "hore" },
  bangga: { wajah: ["hati", "kyaa"], gerak: "loncat", ganti: 3, pose: "hore" },
  ngopi: { wajah: ["happy", "default"], gerak: "napas", mata: [0.3, -0.6], ganti: 5 },
  musik: { wajah: ["kucing"], gerak: "goyang", pose: "rentang" },
  tidur: { wajah: ["sleepy"], gerak: "lunglai" },
  elus: { wajah: ["kucing", "merona", "kyaa"], gerak: "goyang", pose: "belakang" },
  tegur: { wajah: ["cemberut"], gerak: "tolak", pose: "pinggang" },
  marah: { wajah: ["cemberut"], gerak: "getar", pose: "pinggang" },
  seret: { wajah: ["syok"], gerak: "gantung", pose: "hore" },
  bangun: { wajah: ["surprised"], gerak: "loncat" },
};
const CADANGAN: Record<string, string> = { kyaa: "happy", hati: "happy", nangis: "shy", keringat: "amused", cemberut: "focused", muram: "sleepy",
  pusing: "surprised", merona: "shy", datar: "focused", tehe: "smug", kucing: "amused", syok: "surprised" };
const TEKS: Record<string, string> = { santai: "santai", lihat: "santai", ngopi: "istirahat", musik: "istirahat", sapa: "baru mulai", pikir: "berpikir",
  baca: "membaca berkas", cari: "mencari di kode", tulis: "menulis kode", terminal: "menjalankan perintah", jelajah: "melihat ke luar",
  tim: "dibantu tim", tunggu: "menunggu izinmu", rapikan: "merapikan konteks", galat: "ada yang gagal", mogok: "berhenti karena galat",
  selesai: "selesai", bangga: "selesai", lelah: "kuota habis", tidur: "tertidur" };

// ---------- keadaan ----------
let atur = { ukuran: 420, chibi: true, balon: true, kalimat: {} as Record<string, string[]> };
let info: any = { agen: "", label: "", warna: "#8b9bff", keadaan: "santai" };
let siap = false, tata: any = null, muatKe = 0;
let sela: { nama: string; sampai: number } | null = null;   // reaksi sentuhan: menumpang sebentar di atas keadaan kerja
let iseng: { nama: string; sampai: number } | null = null, isengBerikut = performance.now() + 25000, hidupDi = performance.now();
let kini = "", kiniDi = 0;
const TIDUR_MS = 6 * 60000;

/** Yang tampil: diseret › reaksi sentuhan › keadaan AI-nya › iseng › santai. */
function pilihKeadaan(now: number) {
  if (tikus.seret) return "seret";
  if (sela && now > sela.sampai) sela = null;
  if (sela && info.keadaan !== "tunggu") return sela.nama;
  if (info.keadaan !== "santai") { iseng = null; hidupDi = now; isengBerikut = now + 20000; return info.keadaan; }
  if (now - hidupDi > TIDUR_MS) return "tidur";
  if (iseng && now > iseng.sampai) { iseng = null; isengBerikut = now + 25000 + Math.random() * 45000; }
  if (!iseng && now > isengBerikut) iseng = { nama: acak(["ngopi", "musik", "lihat", "lihat"]), sampai: now + 9000 + Math.random() * 6000 };
  return iseng?.nama || "santai";
}
function masuk(nama: string, now: number) {
  const lalu = kini;
  kini = nama; kiniDi = now;
  pasangProperti(nama);
  papan();
  if (balonSampai) balonSampai = Math.min(balonSampai, Math.max(now, ucapDi + 2200));   // kalimat keadaan yang sudah lewat
  if (lalu === "tidur" && nama === "santai") { sela = { nama: "bangun", sampai: now + 1800 }; return; }
  if (nama !== "santai") ucap(nama);
}

// ---------- balon kata ----------
const terakhirUcap: Record<string, string> = {};
let balonSampai = 0, ucapDi = -1e9;
const lamanya = (ms: number) => (ms < 60000 ? `${Math.max(1, Math.round(ms / 1000))} detik` : `${Math.floor(ms / 60000)} menit${ms % 60000 > 5000 ? ` ${Math.round((ms % 60000) / 1000)} detik` : ""}`);
const PENTING = new Set(["tunggu", "galat", "mogok", "lelah", "selesai", "bangga", "sapa", "elus", "tegur", "marah", "seret", "bangun"]);
function ucap(nama: string) {
  const now = performance.now(), penting = PENTING.has(nama);
  if (!atur.balon || (!penting && now - ucapDi < 14000)) return;   // selagi kerja ia berganti-ganti: jangan cerewet
  const isi = [...(KALIMAT[nama] || []), ...(atur.kalimat[nama] || [])], pilih = isi.filter((x) => x !== terakhirUcap[nama]);
  if (!isi.length) return;
  const mentah = acak(pilih.length ? pilih : isi);
  terakhirUcap[nama] = mentah; ucapDi = now;
  $("balon").textContent = mentah.replace("{agen}", info.label || "AI-nya").replace("{lama}", lamanya(info.hasil?.ms || 0)).replace("{langkah}", String(info.hasil?.langkah || 0));
  $("balon").classList.add("tampil");
  balonSampai = nama === "tunggu" ? Infinity : now + 3200 + mentah.length * 45;
}
function tutupBalon() { $("balon").classList.remove("tampil"); balonSampai = 0; }

// ---------- papan nama: aplikasi, keadaan, lama, cincin konteks ----------
const ribu = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(".0", "").replace(".", ",")} jt` : `${Math.round(n / 1000)} rb`);
function papan() {
  const k = info.keadaan === "santai" && ["ngopi", "musik", "tidur"].includes(kini) ? kini : info.keadaan;
  const jam = info.giliranDi ? Date.now() - info.giliranDi : 0;
  $("nama").textContent = (info.label || "Teman Pet") + (info.sibuk > 1 ? ` ×${info.sibuk}` : "");
  $("kerja").textContent = info.ajakan ? "klik kanan › Sambungkan ke" : (TEKS[k] || k) + (jam > 10000 ? ` · ${Math.floor(jam / 60000)}:${String(Math.floor(jam / 1000) % 60).padStart(2, "0")}` : "");
  $("papan").dataset.kerja = String(!!info.giliranDi || info.keadaan === "tunggu");
  const c = info.konteks;
  $("cincin").style.display = c ? "" : "none";
  if (c) {
    $("isiCincin").style.strokeDashoffset = String(100 - c.persen);
    $("isiCincin").style.stroke = c.persen >= 85 ? "#ff5d6c" : c.persen >= 65 ? "#ffb02e" : "var(--agen)";
    $("angka").textContent = c.persen;
  }
  const baris = [info.model && `Model: ${info.model}`, c && `Konteks: ${c.kira ? "±" : ""}${c.persen}% (${ribu(c.terpakai)} dari ${ribu(c.batas)})`,
    ...(info.kuota || []).map((q: any) => `Kuota ${q.menit >= 1440 ? `${Math.round(q.menit / 1440)} hari` : `${Math.round((q.menit || 0) / 60)} jam`}: ${q.persen}% terpakai`),
    info.langkah ? `Langkah giliran ini: ${info.langkah}` : ""].filter(Boolean);
  $("rinci").textContent = baris.join("\n");
}

// ---------- properti ----------
let kaca: SVGGElement | null = null;
function pasangProperti(nama: string) {
  const s = PROPERTI[nama] || {};
  for (const sisi of ["belakang", "depan"] as const) {
    const g = $(`${sisi}Isi`);
    g.innerHTML = s[sisi] || "";
    g.parentNode.parentNode.classList.remove("masuk"); void g.getBoundingClientRect(); g.parentNode.parentNode.classList.add("masuk");
  }
  kaca = document.getElementById("kacaPembesar") as any;
  lensa.style.display = "none";
}
/** Kaca pembesar sungguhan: gambar tokoh yang baru dirender diperbesar di dalam lensanya. */
const lensa = $("lensa") as HTMLCanvasElement, lukis = lensa.getContext("2d")!;
function geserKaca(b: Tubuh) {
  if (!kaca || !tata) return;
  const x = gx * 24, y = -44 - gy * 20, r = 17 * tata.p.s, dpr = devicePixelRatio, n = Math.round(r * 2 * dpr), PERBESAR = 1.6;
  kaca.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
  if (lensa.width !== n) { lensa.width = lensa.height = n; Object.assign(lensa.style, { width: `${r * 2}px`, height: `${r * 2}px` }); }
  const cx = tata.p.x + x * tata.p.s, cy = tata.p.y + y * tata.p.s, m = kanvas.width / parseFloat(kanvas.style.width), sisi = (r * 2 / PERBESAR) * m;
  lukis.clearRect(0, 0, n, n);
  lukis.drawImage(kanvas, (cx - b.x - tata.x0) * m - sisi / 2, (cy - b.y - tata.y0) * m - sisi / 2, sisi, sisi, 0, 0, n, n);
  Object.assign(lensa.style, { display: "block", left: `${cx - r + b.x * 0.6}px`, top: `${cy - r + b.y * 0.6}px` });
}

// ---------- ekspresi ----------
// Dua jenis wajah: preset studio (parameter saja) dan 12 ekspresi berlapis (mulut & tanda emosi). Satu paket bisa punya
// gambar ekspresinya sendiri (face_ekspresi_<id>); kalau tidak, dipakai ekspresi global yang menyesuaikan wajahnya.
const GAMBAR = Object.keys(CADANGAN);
const bobot: Record<string, number> = {}, kirimLalu: Record<string, string> = {};
let gambarAda = new Set<string>(), fitur: { id: string; tampil: boolean; opas: number }[] = [];
let global: Record<string, { params: Param; tampil: string[]; tutup: string[] }> = {}, asal: Record<string, { ada: boolean; opas: number }> = {};
const opasDasar = (q: any) => (q.opacity > 0.001 ? q.opacity : /^eye_[LR]_(closed|starry)/.test(q.id) ? 1 : 0);   // 0 di rig = "pakai 1"
function siapkanWajah(rig: any) {
  for (const o of [bobot, kirimLalu]) for (const k of Object.keys(o)) delete o[k];
  gambarAda = new Set(GAMBAR.filter((id) => rig.parts.some((q: any) => q.id === `face_ekspresi_${id}`)));
  fitur = rig.parts.filter((q: any) => /^(eye_|brow_|nose|mouth_|blush)/.test(q.id) && opasDasar(q) > 0)
    .map((q: any) => ({ id: q.id, tampil: q.visible !== false, opas: opasDasar(q) }));
  asal = Object.fromEntries(rig.parts.map((q: any) => [q.id, { ada: q.visible !== false, opas: opasDasar(q) }]));
  global = {};
  if (!gambarAda.size && asal.ekspresi_global_mulut_kyaa) {
    for (const e of EKSPRESI_GLOBAL) {
      const g = { params: e.params as Param, tampil: [] as string[], tutup: [] as string[] };
      for (const [id, ya] of Object.entries(e.partVisibility || {})) if (asal[id]) (ya ? g.tampil : g.tutup).push(id);
      global[e.id] = g;
    }
  }
}
/** Bobot tiap wajah menuju targetnya, lalu ke parameter & lapisan. Hasil: seberapa penuh ekspresi berlapis (kedip dimatikan). */
function campurWajah(p: Param, dt: number, mau: string) {
  if (CADANGAN[mau] && !gambarAda.has(mau) && !global[mau]) mau = CADANGAN[mau];
  let penuh = 0;
  const st: Record<string, { visible: boolean; opacity: number }> = {}, muncul: Param = {}, tutup: Param = {};
  for (const id of new Set([mau, ...Object.keys(bobot)])) {
    const w0 = bobot[id] || 0, t = id === mau ? 1 : 0, w = Math.abs(t - w0) < 0.004 ? t : w0 + (t - w0) * (1 - Math.exp(-dt * (t ? 14 : 9)));
    bobot[id] = w;
    if (gambarAda.has(id)) {
      penuh += w;
      for (const s of ["", "_efek", "_mulut"]) st[`face_ekspresi_${id}${s}`] = { visible: w > 0.004, opacity: w };
    } else if (global[id]) {
      penuh += w;
      for (const n of global[id].tampil) muncul[n] = Math.max(muncul[n] || 0, w);
      for (const n of global[id].tutup) tutup[n] = Math.min(1, (tutup[n] || 0) + w);
    } else if (id !== "default" && w > 0.002) {
      for (const [n, v] of Object.entries(PRESET[id] || {})) p[n] += (v - (PRESET.default?.[n] ?? DASAR[n] ?? 0)) * w;
    }
  }
  for (const [id, g] of Object.entries(global)) if (bobot[id] > 0.002) for (const [n, v] of Object.entries(g.params)) p[n] += (v - p[n]) * bobot[id];
  for (const n of new Set([...Object.keys(muncul), ...Object.keys(tutup)])) {
    const o = Math.max(asal[n].ada ? 1 : 0, muncul[n] || 0) * (1 - (tutup[n] || 0));
    st[n] = { visible: o > 0.004, opacity: asal[n].opas * o };
  }
  if (gambarAda.size) for (const f of fitur) { const k = 1 - Math.min(1, penuh); st[f.id] = { visible: f.tampil && k > 0.01, opacity: f.opas * k }; }
  const ubah: typeof st = {};
  let ada = false;
  for (const id in st) {
    const kunci = `${+st[id].visible}${st[id].opacity.toFixed(3)}`;
    if (kirimLalu[id] !== kunci) { kirimLalu[id] = kunci; ubah[id] = st[id]; ada = true; }
  }
  if (ada) renderer.updatePartState(ubah);
  return Math.min(1, penuh);
}

// ---------- pose lengan: bagian siap tampil dari pose.ts, ditukar dengan lengan aslinya ----------
let lengan: ReturnType<typeof pilihPose> = { ada: new Set(), asli: {} }, poseMau = "", poseKini = "", poseDi = 0, intip = false;
/** Pilihan pengguna menang; tanpa pilihan, posenya mengikuti keadaan. "diam" = selalu pose asli bajunya. */
function gantiPose(now: number, g: Gaya) {
  if (!lengan.ada.size) return;
  const pose = poseMau === "diam" ? "" : poseMau || g.pose || "", st: Record<string, { visible: boolean; opacity: number }> = {};
  const bingkai = (sisi: "L" | "R") => { const n = POSE_LENGAN[pose]?.[sisi]?.length || 0; return n < 2 ? n - 1 : Math.round((0.5 + Math.sin(now / 105) / 2) * (n - 1)); };
  const n = { L: bingkai("L"), R: bingkai("R") }, kunci = `${pose}${n.L}${n.R}`;
  if (kunci === poseKini) return;
  if (!poseKini.startsWith(pose) || !pose) poseDi = now;
  poseKini = kunci;
  const tampil = new Set((["L", "R"] as const).map((x) => (n[x] < 0 ? "" : namaBagian(pose, x, n[x]))).filter((id) => lengan.ada.has(id)));
  for (const id of lengan.ada) st[id] = { visible: tampil.has(id), opacity: 1 };
  for (const x of ["L", "R"] as const) if (lengan.asli[x]) st[lengan.asli[x]!] = { visible: n[x] < 0 || !lengan.ada.has(namaBagian(pose, x, n[x])), opacity: 1 };
  renderer.updatePartState(st);
}

// ---------- gerak: kepala & badan lewat parameter, tubuh utuh lewat transform kanvas (melenting, melompat, menggantung) ----------
const kursor = { x: 0, y: 0, di: -1e9 };
let miringTetap = 0;   // dari kostum: menegakkan kepala yang aslinya miring, atau memiringkannya mengikuti pose baju
let gx = 0, gy = 0, ayun = 0, ayunV = 0, posX = 0;
type Tubuh = { y: number; sx: number; sy: number; r: number; x: number };
function gerakkan(p: Param, dt: number, now: number, g: Gaya): Tubuh {
  const s = now / 1000, t = (now - kiniDi) / 1000, b: Tubuh = { x: 0, y: 0, sx: 1, sy: 1, r: 0 };
  const hidup = tata.rebah ? 0 : 1;   // rebah: wajah menyatu dengan badannya, kepala tak boleh berputar
  let [mx, my] = g.mata || [0, 0];
  const jarak = Math.hypot(kursor.x - tata.kepala[0], kursor.y - tata.kepala[1]);
  if (now - kursor.di < 1600 && jarak < 520 && kini !== "tidur") { mx = klem((kursor.x - tata.kepala[0]) / 260); my = klem((tata.kepala[1] - kursor.y) / 260); }
  if (g.gerak === "cari") { mx = Math.sin(s * 1.5) * 0.9; my = Math.cos(s * 1.1) * 0.45; }
  if (g.gerak === "toleh") { mx = klem(mx + Math.sin(s * 0.9) * 0.7); }
  const k = 1 - Math.exp(-dt * 7);
  gx += (mx - gx) * k; gy += (my - gy) * k;
  p.ParamEyeBallX += gx * 0.85; p.ParamEyeBallY += gy * 0.7;
  p.ParamAngleX += (gx * 18 + Math.sin(s * 0.6)) * hidup;
  p.ParamAngleY += gy * 13 * hidup;
  p.ParamAngleZ += (-gx * 4 + Math.sin(s * 0.43) * 1.4) * hidup + miringTetap;
  p.ParamBodyAngleX += gx * 6 * hidup;
  const U = tata.u, denyut = (f: number) => Math.abs(Math.sin(s * Math.PI * f));
  b.y = Math.sin(s * 1.6) * U * 0.012;   // selalu sedikit melayang
  switch (g.gerak) {
    case "miring": p.ParamAngleZ += (9 + Math.sin(s * 0.9) * 3) * hidup; break;
    case "tunduk": p.ParamAngleZ += Math.sin(s * 0.8) * 3 * hidup; p.ParamAngleX += Math.sin(s * 1.3) * 6 * hidup; break;
    case "cari": b.r = Math.sin(s * 1.5) * 2.4; break;
    case "ketik": { const d = denyut(3.2); b.sy = 1 - d * 0.018; b.sx = 1 + d * 0.012; p.ParamAngleZ += Math.sin(s * 2.1) * 3 * hidup; break; }
    case "angguk": p.ParamAngleY -= denyut(0.8) * 8 * hidup; break;
    case "goyang": b.r = Math.sin(s * 4.2) * 3.2; p.ParamAngleZ += Math.sin(s * 4.2 + 0.6) * 7 * hidup; b.y -= denyut(1.34) * U * 0.03; break;
    case "loncat": {
      const f = (t * 1.25) % 2.2, h = f < 1 ? Math.sin(f * Math.PI) : 0, d = f > 1 && f < 1.25 ? Math.sin((f - 1) * 4 * Math.PI) : 0;
      b.y -= h * U * 0.17; b.sy = 1 + h * 0.035 - d * 0.07; b.sx = 1 - h * 0.02 + d * 0.05; p.ParamAngleY += h * 7 * hidup; break;
    }
    case "getar": { const a = Math.max(0.12, 1 - t / 1.2); b.x = Math.sin(s * 46) * U * 0.022 * a; b.y -= Math.max(0, Math.sin(Math.min(1, t / 0.28) * Math.PI)) * U * 0.12; break; }
    case "lunglai": p.ParamAngleY -= (11 + Math.sin(s * 0.9) * 3) * hidup; p.ParamAngleZ += (7 + Math.sin(s * 0.9) * 2) * hidup; b.sy = 1 + Math.sin(s * 1.5) * 0.008; break;
    case "tolak": p.ParamAngleX += Math.sin(Math.min(1, t / 1.1) * Math.PI * 4) * 14 * hidup; break;
  }
  const ganti = (now - poseDi) / 1000;   // ganti pose: sedikit memantul
  if (poseDi && ganti < 0.3) { const d = Math.sin(ganti / 0.3 * Math.PI) * 0.05; b.sy *= 1 - d; b.sx *= 1 + d; }
  // diseret: badan tertinggal di belakang kursor lalu berayun kembali
  ayunV += (-ayun * 60 - ayunV * 6) * dt; ayun += ayunV * dt;
  b.r += klem(ayun, -26, 26);
  if (g.gerak === "gantung") { b.y -= U * 0.05; b.sy = 1.03; p.ParamAngleY += 6 * hidup; }
  return b;
}

// ---------- muat & tata letak ----------
const BAWAH = 44;   // ruang papan nama
/** Kotak piksel berisi (px rig), dibaca dari gambar yang baru dirender: kotak bagian di rig sering jauh lebih besar. */
function ukurIsi(rig: any) {
  const kecil = 200 / Math.max(rig.canvasWidth, rig.canvasHeight), w = Math.ceil(rig.canvasWidth * kecil), h = Math.ceil(rig.canvasHeight * kecil);
  const c = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true })!;
  c.drawImage(kanvas, 0, 0, w, h);
  const d = c.getImageData(0, 0, w, h).data;
  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
  return x1 ? { x0: x0 / kecil, x1: x1 / kecil, y0: y0 / kecil, y1: y1 / kecil } : { x0: 0, x1: rig.canvasWidth, y0: 0, y1: rig.canvasHeight };
}
function tataLetak(rig: any, F: number[] | null) {
  const L = innerWidth, T = innerHeight, isi = ukurIsi(rig), kotak = (id: string) => rig.parts.find((q: any) => q.id === id)?.bounds;
  const wajah = kotak("face_base") || { x: rig.headPivot[0] - 60, y: rig.headPivot[1] - 60, w: 120, h: 150 };
  const ubun = Math.min(kotak("hair_bangs")?.y ?? wajah.y, wajah.y), dagu = wajah.y + wajah.h, cx = wajah.x + wajah.w / 2;
  const ke = (x: number, y: number) => (F ? [F[0] * x + F[1] * y + F[2], F[3] * x + F[4] * y + F[5]] : [x, y]);
  const besar = F ? Math.hypot(F[0], F[3]) : 1, tKepala = Math.max(40, dagu - ubun) * besar;
  // Kepala semua tokoh seukuran (27 % tinggi jendela), diperkecil bila tokohnya jadi keluar jendela.
  const atasBebas = T * 0.17;
  let k = Math.min((T * 0.27) / tKepala, (T - BAWAH - atasBebas) / (isi.y1 - isi.y0), (L - 6) / (isi.x1 - isi.x0));
  // rambut & sayap yang melebar boleh menggeser tokohnya, tapi kepalanya tetap sedekat mungkin ke tengah
  const [hx, hy] = ke(cx, (ubun + dagu) / 2);
  const x0 = klem(L / 2 - hx * k, 3 - isi.x0 * k, L - 3 - isi.x1 * k), dasar = T - BAWAH;
  // mengintip: badannya diturunkan di balik tepi, tinggal kepala & bahu yang kelihatan
  const y0 = intip && !F ? Math.max(dasar - isi.y1 * k, dasar - ke(cx, dagu)[1] * k - tKepala * k * 0.3) : dasar - isi.y1 * k;
  Object.assign(kanvas.style, { left: `${x0}px`, top: `${y0}px`, width: `${rig.canvasWidth * k}px`, height: `${rig.canvasHeight * k}px` });
  kanvas.style.transformOrigin = `${(isi.x0 + isi.x1) / 2 * k}px ${isi.y1 * k}px`;
  const [dx, dy] = ke(cx, dagu), u = tKepala * k;
  const batas = klem((u * 1.12) / 100, 0.6, 2);   // satuan properti
  const px = klem(x0 + dx * k, 100 * batas, L - 100 * batas);
  document.body.classList.toggle("intip", intip && !F);
  $("panggung").style.clipPath = intip && !F ? `inset(-100vh -100vw ${BAWAH}px)` : "";
  $("tepi").style.width = `${Math.min(L - 16, u * 1.9)}px`; $("tepi").style.left = `${klem(px, u, L - u)}px`;
  for (const id of ["belakangIsi", "depanIsi"]) $(id).setAttribute("transform", `translate(${px} ${y0 + dy * k}) scale(${batas})`);
  const kepala: [number, number] = [x0 + hx * k, y0 + hy * k];
  $("balon").style.setProperty("--x", `${klem(kepala[0], 90, L - 90)}px`);
  $("balon").style.bottom = `${Math.min(T - 40, T - (y0 + isi.y0 * k) + 6)}px`;
  return { k, x0, y0, u, kepala, p: { x: px, y: y0 + dy * k, s: batas }, rebah: !!F, leher: [x0 + rig.neckPivot[0] * k, y0 + rig.neckPivot[1] * k], r: (Math.max(wajah.w * 0.75, (dagu - ubun) * 0.62)) * besar * k };
}

let salinan: string[] = [];
async function ambilRig(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`rig ${r.status}`);
  const mentah = await r.json();
  for (const q of mentah.parts) q.src = new URL(String(q.src).replace(/^(\.\/)?(characters\/[^/]+|model)\//, ""), url).href;
  return mentah;
}

async function pasang(k: any) {
  const giliran = ++muatKe;
  const mentah = await ambilRig(k.url);
  let rig: any = parseRigManifest(mentah, k.id);
  let miring = 0;
  const bajuLain: any = k.kostum && parseRigManifest(await ambilRig(k.kostum.url), k.kostum.id);
  let badan: any = bajuLain ? await rapikan(bajuLain, k.kostum.rapikan) : rig;
  if (k.warna) badan = await gantiWarna(badan, k.warna, k.utama, k.krem, k.kecuali);
  if (k.lengan) badan = await tambahPose(badan, k.lengan);
  if (bajuLain) { const jadi = pakaiKostum(await rapikan(rig, k.kostum.rapikanKepala), badan, k.kostum); miring = jadi.miring; badan = jadi; }
  if (badan !== rig) rig = { ...lapangkan(badan), contentHash: `${rig.contentHash}+${bajuLain?.contentHash || ""}-${JSON.stringify([k.kostum, k.warna, k.lengan])}` };
  const chibi = atur.chibi && await bisaChibi(rig, mentah);
  if (chibi) rig = { ...buatChibi(rig), contentHash: `${(rig as any).contentHash}-chibi` };   // kunci simpanan mesinnya: bentuk chibi & asli jangan tertukar
  if (!rig.parts.some((q: any) => q.id.startsWith("face_ekspresi_"))) rig = tambahEkspresiGlobal(rig);
  // tangan bergambar milik gestur disembunyikan: pet tidak memakainya
  rig = { ...rig, parts: rig.parts.map((q: any) => (/^body_gestur_/.test(q.id) ? { ...q, visible: false } : q)) };
  if (giliran !== muatKe) return;
  if (siap) { kanvas.style.opacity = "0"; await new Promise((ok) => setTimeout(ok, 180)); }
  siap = false;
  fisika.reset();
  Object.assign(kanvas.style, { transform: "", width: `${rig.canvasWidth}px`, height: `${rig.canvasHeight}px` });
  await renderer.loadRig(rig, { bangsShadow: { alpha: 0.2, offsetY: 11 }, ...(k.render || {}) });
  if (giliran !== muatKe) return;
  salinan.forEach((u) => URL.revokeObjectURL(u));   // salinan bagian kostum sebelumnya
  salinan = rig.parts.map((q: any) => q.src).filter((u: string) => u.startsWith("blob:"));
  siapkanWajah(rig);
  lengan = pilihPose(rig); poseKini = ""; poseDi = 0; poseMau = k.pose || ""; intip = !!k.intip;
  renderer.render({ ...DASAR }, OPSI);
  tata = tataLetak(rig, Array.isArray(mentah.faceFrame) ? mentah.faceFrame : null);
  miringTetap = miring;
  FISIKA.clothIntensity = chibi ? 0.7 : 1.15;
  siap = true;
  requestAnimationFrame(() => { kanvas.style.opacity = "1"; });
  pet.siap(k.id);
}

// ---------- bingkai ----------
let lalu = 0, papanDi = 0;
function bingkai(now: number) {
  requestAnimationFrame(bingkai);
  const nama = pilihKeadaan(now);
  if (nama !== kini) masuk(nama, now);
  if (balonSampai && now > balonSampai) tutupBalon();
  if (now - papanDi > 1000) { papanDi = now; papan(); }
  const cepat = !["santai", "tidur"].includes(nama) || now - kursor.di < 1500;
  if (now - lalu < 1000 / (cepat ? 30 : 15) - 2) return;
  const dt = Math.min(0.1, lalu ? (now - lalu) / 1000 : 0.016);
  lalu = now;
  if (!siap) return;
  const g = GAYA[nama] || GAYA.santai, p: Param = { ...DASAR };
  const wajah = g.wajah[Math.floor((now - kiniDi) / 1000 / (g.ganti || 1e9)) % g.wajah.length];
  const penuh = campurWajah(p, dt, wajah);
  gantiPose(now, g);
  const b = gerakkan(p, dt, now, g);
  kanvas.style.transform = `translate(${b.x.toFixed(2)}px,${b.y.toFixed(2)}px) rotate(${b.r.toFixed(2)}deg) scale(${b.sx.toFixed(4)},${b.sy.toFixed(4)})`;
  $("depan").style.transform = `translate(${(b.x * 0.6).toFixed(2)}px,${(b.y * 0.6).toFixed(2)}px)`;
  renderer.render(fisika.update(dt, p, FISIKA, wajah !== "sleepy" && penuh < 0.02), OPSI);
  geserKaca(b);
  if (!tikus.tekan) periksaTikus();
}
requestAnimationFrame(bingkai);

// ---------- tetikus: jendelanya tembus klik, kecuali tepat di atas tokoh / papannya ----------
// Letak kursor dikirim proses utama (jendela tembus klik tidak menerima gerakan tetikus di semua sistem).
const tikus = { kena: false, tekan: null as null | { x: number; y: number; sx: number; sy: number }, seret: false };
function periksaTikus() {
  const { x, y } = kursor, dalam = x >= 0 && y >= 0 && x < innerWidth && y < innerHeight;
  const kena = dalam && (!!document.elementFromPoint(x, y)?.closest("#papan") || renderer.isOpaqueAtClientPoint(x, y, 24));
  document.body.classList.toggle("dekat", dalam && kena);
  if (kena !== tikus.kena) { tikus.kena = kena; pet.tembus(!kena); }
}
const diKepala = (x: number, y: number) => !!tata && Math.hypot(x - tata.kepala[0], (y - tata.kepala[1]) * 0.9) < tata.r;
let tegurDi: number[] = [];
function reaksi(nama: string, detik: number) {
  hidupDi = performance.now(); isengBerikut = hidupDi + 20000;
  if (kini === nama) { if (sela) sela.sampai = hidupDi + detik * 1000; return; }
  sela = { nama, sampai: hidupDi + detik * 1000 };
}
function sentuh(x: number, y: number) {
  if (diKepala(x, y)) { reaksi("elus", 3); return; }
  const now = performance.now();
  tegurDi = [...tegurDi.filter((t) => now - t < 10000), now];
  reaksi(tegurDi.length > 1 ? "marah" : "tegur", 2.8);
}
// Elus tanpa klik: kursor digosok bolak-balik di atas kepala (3 kali berbalik dalam 1,4 detik).
const gosok = { x: NaN, arah: 0, balik: [] as number[] };
function pantauElus(x: number, y: number) {
  if (!siap || tikus.tekan || !diKepala(x, y)) { gosok.x = NaN; gosok.balik.length = 0; return; }
  if (Number.isNaN(gosok.x)) { gosok.x = x; return; }
  const d = x - gosok.x, arah = Math.sign(d), now = performance.now();
  if (Math.abs(d) < 4) return;
  if (gosok.arah && arah !== gosok.arah) {
    gosok.balik = [...gosok.balik.filter((t) => now - t < 1400), now];
    if (gosok.balik.length >= 3) { gosok.balik.length = 0; reaksi("elus", 3); }
  }
  gosok.arah = arah; gosok.x = x;
}
addEventListener("mousedown", (e) => { if (e.button === 0) { tikus.tekan = { x: e.clientX, y: e.clientY, sx: e.screenX, sy: e.screenY }; posX = e.screenX; } });
addEventListener("mousemove", (e) => {
  const t = tikus.tekan;
  if (!t) return;
  if (!tikus.seret && Math.hypot(e.screenX - t.sx, e.screenY - t.sy) > 5) { tikus.seret = true; pet.seret(true); }
  if (tikus.seret) { ayunV += klem((e.screenX - posX) * 7, -220, 220); posX = e.screenX; }
});
function lepas(e?: MouseEvent) {
  const t = tikus.tekan;
  tikus.tekan = null;
  if (tikus.seret) { tikus.seret = false; pet.seret(false); hidupDi = performance.now(); }
  else if (t && e && !(e.target as Element).closest?.("#papan")) sentuh(t.x, t.y);
}
addEventListener("mouseup", (e) => { if (e.button === 0) lepas(e); });
addEventListener("blur", () => lepas());
addEventListener("contextmenu", (e) => { e.preventDefault(); pet.menu(); });

// ---------- dari proses utama ----------
pet.dengar("atur", (a: any) => { atur = { ...atur, ...a }; if (!atur.balon) tutupBalon(); });
pet.dengar("karakter", (k: any) => pasang(k).catch((e) => pet.galat(`${k.id}: ${e.message}`)));
pet.dengar("info", (i: any) => {
  const baru = i.keadaan !== info.keadaan;
  info = i;
  document.documentElement.style.setProperty("--agen", i.warna);
  if (baru && i.keadaan !== "tunggu" && balonSampai === Infinity) tutupBalon();
  papan();
});
pet.dengar("kursor", (c: any) => {
  if (Math.abs(c.x - kursor.x) + Math.abs(c.y - kursor.y) > 2) {
    kursor.di = performance.now();
    if (tikus.kena) hidupDi = kursor.di;
  }
  kursor.x = c.x; kursor.y = c.y;
  pantauElus(c.x, c.y);
});
pet.dengar("pose", (p: string) => { poseMau = p; });
pet.dengar("pamit", () => document.body.classList.add("pamit"));
let audio: AudioContext | null = null;
/** Dua-tiga nada pendek, dibuat di tempat: naik = selesai, berulang = butuh kamu. */
pet.dengar("bunyi", (jenis: string) => {
  audio ??= new AudioContext();
  const nada = ({ selesai: [659, 784, 1047], tunggu: [880, 660, 880], galat: [330, 262] } as Record<string, number[]>)[jenis] || [];
  nada.forEach((f, i) => {
    const o = audio!.createOscillator(), v = audio!.createGain(), t = audio!.currentTime + i * 0.12;
    o.type = "sine"; o.frequency.value = f;
    v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(0.06, t + 0.02); v.gain.exponentialRampToValueAtTime(0.0005, t + 0.35);
    o.connect(v).connect(audio!.destination); o.start(t); o.stop(t + 0.4);
  });
});
(window as any).__pet = { get kini() { return kini; }, get tata() { return tata; }, get siap() { return siap; }, reaksi, paksa: (d: any) => { info = { ...info, ...d }; } };
pet.mulai();
