// Angka pemakaian dari catatan sesi: berapa token yang sedang dipegang model (konteks), dan sisa kuota bila ada.
// Yang dibaca hanya ekor berkasnya, dan yang keluar dari sini hanya angka.
import { closeSync, fstatSync, openSync, readSync } from "node:fs";

function ekor(berkas, ukuran = 256 * 1024) {
  const f = openSync(berkas, "r");
  try {
    const n = fstatSync(f).size, dari = Math.max(0, n - ukuran), b = Buffer.alloc(n - dari);
    readSync(f, b, 0, b.length, dari);
    const baris = b.toString("utf8").split("\n");
    if (dari) baris.shift();   // baris pertama terpotong
    return baris.reverse();
  } finally { closeSync(f); }
}
const urai = (x) => { try { return JSON.parse(x); } catch { return null; } };
const isi = (terpakai, batas) => (terpakai > 0 && batas > 0 ? { terpakai, batas, persen: Math.min(100, Math.round((terpakai / batas) * 100)) } : null);

/** Bidang context_window pada hook Claude Code versi baru (bentuknya sama dengan milik status line). */
export function konteksDariHook(p) {
  const c = p.context_window;
  if (!c || typeof c !== "object") return null;
  const batas = Number(c.context_window_size), u = c.current_usage;
  const pakai = u && typeof u === "object"
    ? (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0)
    : (Number(c.used_percentage) / 100) * batas;
  return isi(Math.round(pakai), batas);
}

export function konteksClaude(berkas, model = "") {
  for (const b of ekor(berkas)) {
    if (!b.includes('"usage"')) continue;
    const d = urai(b), u = d?.message?.usage;
    if (d?.type !== "assistant" || d.isSidechain || !u) continue;   // sidechain = asisten pembantu, konteksnya sendiri
    const t = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.output_tokens || 0);
    if (!t) continue;
    const k = isi(t, /\[1m\]/i.test(model) || t > 200_000 ? 1_000_000 : 200_000);
    return k && { ...k, kira: true };   // catatannya tak menyebut batas jendelanya: 200 rb, atau 1 jt bila sudah lewat
  }
  return null;
}

export function pakaiCodex(berkas) {
  for (const b of ekor(berkas)) {
    if (!b.includes("token_count")) continue;
    const p = urai(b)?.payload;
    if (p?.type !== "token_count") continue;
    const jendela = (w) => (w && Number.isFinite(w.used_percent)
      ? { persen: Math.min(100, Math.round(w.used_percent)), menit: w.window_minutes ?? null, pulihDi: w.resets_at ? w.resets_at * 1000 : null } : null);
    const kuota = [jendela(p.rate_limits?.primary), jendela(p.rate_limits?.secondary)].filter(Boolean);
    return { konteks: isi(p.info?.last_token_usage?.total_tokens, p.info?.model_context_window), kuota: kuota.length ? kuota : null };
  }
  return null;
}

/** Angka untuk satu hook; aplikasi yang catatannya tidak dikenal tidak diberi angka. */
export function pemakaian(p, agen, model) {
  try {
    if (agen === "claude") {
      if (p.agent_id) return null;
      const k = konteksDariHook(p) || (p.transcript_path && konteksClaude(p.transcript_path, model || p.model || ""));
      return k ? { konteks: k } : null;
    }
    if (agen === "codex" && p.transcript_path) return pakaiCodex(p.transcript_path);
  } catch { /* berkasnya belum ada */ }
  return null;
}
