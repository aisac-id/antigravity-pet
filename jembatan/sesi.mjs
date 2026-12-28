// Jembatan: sinyal hook dari bermacam aplikasi AI coding → satu bahasa keadaan. Tanpa dependensi.
// Yang disimpan hanya keadaan & angka. Isi prompt, argumen alat, hasil alat, dan nama folder tidak pernah ditulis.
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

export const DATA = path.isAbsolute(process.env.TEMAN_PET_DATA || "") ? process.env.TEMAN_PET_DATA : path.join(homedir(), ".teman-pet");
export const FOLDER_SESI = path.join(DATA, "sesi");
export const AGEN = {
  claude: "Claude Code", codex: "Codex", gemini: "Gemini CLI", cursor: "Cursor", antigravity: "Antigravity",
};
const DETIK = 1000, MENIT = 60 * DETIK;

// ---------- nama peristiwa & alat ----------
const PERISTIWA = {
  sessionstart: "mulai",
  userpromptsubmit: "prompt", beforeagent: "prompt", beforesubmitprompt: "prompt",
  preinvocation: "pikir", postcompact: "pikir", postinvocation: "usai",
  pretooluse: "alat", beforetool: "alat",
  posttooluse: "usai", aftertool: "usai", posttoolusefailure: "gagal",
  permissionrequest: "tunggu", notification: "kabar",
  precompact: "rapikan", precompress: "rapikan",
  stop: "selesai", afteragent: "selesai", stopfailure: "mogok", interrupt: "batal", sessionend: "tutup",
};
const rapi = (x) => String(x || "").replace(/[^a-z]/gi, "").toLowerCase();

/** Nama alat dari aplikasi mana pun → jenis kerja. Yang khusus dulu: "web_search" itu jelajah, bukan cari di kode. */
export function jenisAlat(nama) {
  const n = String(nama || "").toLowerCase().replace(/^(client:|default_api:|cortex_step_type_)+/, "");
  if (!n) return "pikir";
  if (/^(task|agent|delegate|spawn|subagent|invoke_subagent|workflow)|_agent$/.test(n)) return "tim";
  if (/^mcp/.test(n)) return "jelajah";
  if (/web|browser|browse|fetch|open_url|navigate|google/.test(n)) return "jelajah";
  if (/write|edit|patch|replace|create_file|delete|notebook|insert|rename|undo/.test(n)) return "tulis";
  if (/^(bash|shell|powershell|exec|run_|command|terminal|send_command|kill|unified_exec)|shell_command/.test(n)) return "terminal";
  if (/grep|glob|search|find|query|lookup/.test(n)) return "cari";
  if (/read|view|list|ls$|cat$|open|outline|tail/.test(n)) return "baca";
  return "pikir";
}

const angka = (x) => (Number.isFinite(Number(x)) && x !== null && x !== "" ? Number(x) : null);
/** Hasil alat menandakan gagal? Pembatalan oleh pengguna bukan galat. */
function gagalkah(p) {
  if (p.is_interrupt === true || p.failure_type === "aborted") return false;
  const r = p.tool_response && typeof p.tool_response === "object" ? p.tool_response : p.toolResult || {};
  const kode = angka(p.exitCode ?? p.exitStatus ?? r.exitCode ?? r.exit_code);
  return Boolean(p.error || r.error || (kode !== null && kode !== 0));
}
/** Alasan berhenti (Antigravity: terminationReason, Cursor: status). */
function alasanBerhenti(p) {
  const a = String(p.terminationReason || p.status || "").toUpperCase();
  if (/CANCEL|ABORT|INTERRUPT/.test(a)) return "batal";
  if (/ERROR|FAIL|(^|_)MAX_/.test(a) || p.error) return "mogok";
  return "selesai";
}

// ---------- satu langkah ----------
/** Sesi lama + satu peristiwa → sesi baru. null = abaikan, "hapus" = sesi ditutup. */
export function langkah(p, agen, lama, kini = Date.now()) {
  let jenis = PERISTIWA[rapi(p.hook_event_name ?? p.hookEventName ?? p.peristiwa)];
  if (!jenis) return null;
  if (jenis === "kabar") {   // hanya kabar yang memang butuh kamu
    if (!/permission|needsinput|elicitationdialog|elicitationurl/.test(rapi(p.notification_type))) return null;
    jenis = "tunggu";
  }
  if (jenis === "selesai") jenis = alasanBerhenti(p);
  if (jenis === "tutup") return "hapus";
  const model = typeof p.model === "string" ? p.model : p.model?.id || p.modelName || p.model_name;
  const s = { v: 1, agen, model: lama?.model || null, keadaan: "santai", kerja: null, usaiDi: null, giliranDi: null, langkah: 0,
    galatSampai: 0, konteks: null, kuota: null, ...lama, id: randomUUID().slice(0, 8), diperbarui: kini };
  if (typeof model === "string" && model.length < 120) s.model = model;
  const jalan = s.giliranDi !== null;
  const mulaiGiliran = () => { if (!jalan || jenis === "prompt") { s.giliranDi = kini; s.langkah = 0; s.galatSampai = 0; } };
  const kerja = (k) => { s.keadaan = "kerja"; s.kerja = k; s.usaiDi = null; };
  switch (jenis) {
    case "mulai": Object.assign(s, { keadaan: "sapa", kerja: null, giliranDi: null, langkah: 0, galatSampai: 0 }); break;
    case "prompt": mulaiGiliran(); kerja("pikir"); break;
    case "pikir":   // Antigravity mengirim ini tiap memanggil model: jangan menimpa kerja yang baru saja tampil
      mulaiGiliran();
      if (s.keadaan !== "kerja" || !s.kerja || s.kerja === "rapikan") kerja("pikir");
      else s.usaiDi ??= kini;
      break;
    case "alat":
      mulaiGiliran(); kerja(jenisAlat(p.tool_name ?? p.toolCall?.name ?? p.toolName)); s.langkah++;
      break;
    case "usai": case "gagal":
      if (!jalan) return null;   // hook latar yang datang sesudah giliran selesai
      if (jenis === "gagal" ? !(p.is_interrupt === true || p.failure_type === "aborted") : gagalkah(p)) s.galatSampai = kini + 5 * DETIK;
      s.keadaan = "kerja"; s.kerja ??= "pikir";   // izin sudah dijawab
      s.usaiDi = kini;
      break;
    case "tunggu": mulaiGiliran(); s.keadaan = "tunggu"; break;
    case "rapikan": s.keadaan = "kerja"; s.kerja = "rapikan"; s.usaiDi = null; break;
    case "batal": Object.assign(s, { keadaan: "santai", kerja: null, giliranDi: null, galatSampai: 0 }); break;
    case "mogok":
      Object.assign(s, { keadaan: /rate_limit|billing|quota|limit/i.test(String(p.error || p.terminationReason || "")) ? "lelah" : "mogok",
        kerja: null, giliranDi: null, galatSampai: 0 });
      break;
    case "selesai": {
      if (lama && lama.keadaan === "selesai" && !jalan) return null;   // Stop ganda
      const lama_ms = jalan ? kini - s.giliranDi : 0;
      s.hasil = { ms: lama_ms, langkah: s.langkah, besar: lama_ms >= MENIT || s.langkah >= 8 };
      Object.assign(s, { keadaan: "selesai", kerja: null, giliranDi: null, galatSampai: 0 });
    }
  }
  return s;
}

/** Sesi → yang ditampilkan sekarang. Aplikasi AI bisa mati tanpa pamit, jadi tiap keadaan punya batas waktu. */
export function tampilan(s, kini = Date.now()) {
  const umur = kini - s.diperbarui;
  if (s.galatSampai > kini && s.keadaan === "kerja") return "galat";
  if (s.keadaan === "kerja") {
    const batas = ["terminal", "tim", "jelajah"].includes(s.kerja) && !s.usaiDi ? 20 * MENIT : 5 * MENIT;
    if (umur > batas) return "santai";
    return s.usaiDi && kini - s.usaiDi > 4 * DETIK ? "pikir" : s.kerja || "pikir";
  }
  const lama = { sapa: 5 * DETIK, selesai: 8 * DETIK, mogok: 12 * DETIK, lelah: 2 * MENIT, tunggu: 60 * MENIT }[s.keadaan] || 0;
  if (umur > lama) return "santai";
  return s.keadaan === "selesai" && s.hasil?.besar ? "bangga" : s.keadaan;
}

const PENTING = { tunggu: 5, galat: 4, mogok: 3, lelah: 3, selesai: 2, bangga: 2, sapa: 1, santai: 0 };
/** Banyak sesi → satu baris per aplikasi, yang paling perlu dilihat dulu. */
export function perAgen(daftar, kini = Date.now()) {
  const hasil = new Map();
  for (const s of daftar) {
    const keadaan = tampilan(s, kini), nilai = PENTING[keadaan] ?? 3.5;   // semua jenis kerja di atas "selesai"
    const kerja = nilai === 3.5 || keadaan === "galat" || keadaan === "tunggu";
    const lama = hasil.get(s.agen);
    const isi = { agen: s.agen, label: AGEN[s.agen] || s.agen, model: s.model, keadaan, nilai, kerja, id: s.id, diperbarui: s.diperbarui,
      giliranDi: s.giliranDi, langkah: s.langkah, hasil: s.hasil || null, konteks: s.konteks, kuota: s.kuota, sibuk: (lama?.sibuk || 0) + (kerja ? 1 : 0) };
    if (!lama || nilai > lama.nilai || (nilai === lama.nilai && s.diperbarui > lama.diperbarui)) hasil.set(s.agen, isi);
    else lama.sibuk = isi.sibuk;
  }
  return [...hasil.values()].sort((a, b) => b.nilai - a.nilai || b.diperbarui - a.diperbarui);
}

// ---------- berkas ----------
const tidur = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
export const bacaJson = (f, d = null) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return d; } };
export function tulisJson(f, isi) {
  mkdirSync(path.dirname(f), { recursive: true });
  const t = `${f}.${process.pid}.tmp`;
  writeFileSync(t, JSON.stringify(isi, null, 1), { mode: 0o600 });
  for (let i = 0; ; i++) {   // Windows: rename ditolak selama berkasnya sedang dibaca
    try { renameSync(t, f); return; } catch (e) { if (i >= 8) { rmSync(t, { force: true }); throw e; } tidur(8); }
  }
}
/** Id sesi diacak satu arah: nama berkas tak bisa dipakai menemukan obrolannya. */
export const berkasSesi = (agen, id, folder = FOLDER_SESI) =>
  path.join(folder, `${agen}-${createHash("sha256").update(String(id || "tanpa-id")).digest("hex").slice(0, 12)}.json`);

/** Ubah satu sesi di bawah kunci: beberapa hook bisa jalan bersamaan. */
export function catat(p, agen, { kini = Date.now(), folder = FOLDER_SESI, tambahan = null } = {}) {
  const f = berkasSesi(agen, p.session_id ?? p.conversation_id ?? p.conversationId ?? p.sessionId, folder), kunci = `${f}.kunci`;
  mkdirSync(folder, { recursive: true });
  let pegang = false;
  for (let i = 0; i < 60 && !pegang; i++) {
    try { mkdirSync(kunci); pegang = true; } catch {
      try { if (Date.now() - statSync(kunci).mtimeMs > 2000) rmSync(kunci, { recursive: true, force: true }); } catch { /* sudah dilepas */ }
      tidur(5);
    }
  }
  if (!pegang) return null;
  try {
    const lama = bacaJson(f);
    const baru = langkah(p, agen, lama?.v === 1 ? lama : null, kini);
    if (baru === "hapus") { rmSync(f, { force: true }); return "hapus"; }
    if (!baru) return null;
    for (const [k, v] of Object.entries(tambahan?.() || {})) if (v) baru[k] = v;
    tulisJson(f, baru);
    return baru;
  } finally { rmSync(kunci, { recursive: true, force: true }); }
}

/** Semua sesi yang masih segar; yang lebih tua dari sehari dibuang. */
export function semuaSesi({ folder = FOLDER_SESI, kini = Date.now() } = {}) {
  let nama = [];
  try { nama = readdirSync(folder).filter((n) => n.endsWith(".json")); } catch { return []; }
  const hasil = [];
  for (const n of nama) {
    const f = path.join(folder, n), s = bacaJson(f);
    if (s?.v === 1 && AGEN[s.agen]) {
      if (kini - s.diperbarui > 24 * 60 * MENIT) rmSync(f, { force: true });
      else hasil.push(s);
    }
  }
  return hasil;
}
