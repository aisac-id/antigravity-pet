#!/usr/bin/env node
// Memasang, memeriksa, atau melepas hook pet di aplikasi AI.
//   node jembatan/pasang.mjs                  pasang di semua aplikasi yang ada di komputer ini
//   node jembatan/pasang.mjs pasang codex     satu aplikasi saja (claude codex gemini cursor antigravity)
//   node jembatan/pasang.mjs status | lepas [aplikasi…]
// Berkas setelan yang sudah ada dicadangkan sekali sebelum diubah, hook lain di dalamnya tidak disentuh, dan berkas yang
// tidak bisa dibaca sebagai JSON tidak ditulis sama sekali.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { AGEN } from "./sesi.mjs";

const SINI = path.dirname(fileURLToPath(import.meta.url));
const MODUL = ["kait.mjs", "sesi.mjs", "konteks.mjs"];
const TANDA = /[\\/]\.?teman-pet[\\/]kait[\\/]kait\.mjs/;   // pengenal hook milik kita

/** Hook menunjuk salinan di folder data, jadi tetap jalan walau folder proyek ini dipindah. */
export function lingkungan({ rumah = homedir(), data = path.join(rumah, ".teman-pet"), platform = process.platform } = {}) {
  const kait = path.join(data, "kait", "kait.mjs").replace(/\\/g, "/");
  // Windows: "node" polos dipahami cmd, PowerShell & Git Bash (jalur node.exe berkutip ditolak PowerShell).
  // macOS/Linux: aplikasi yang dibuka dari ikon sering tak punya PATH lengkap, jadi jalur penuh.
  const node = platform === "win32" ? "node" : `"${process.execPath}"`;
  return { rumah, data, kait, perintah: (agen) => `${node} "${kait}" --agen ${agen}` };
}

const kelompok = (peristiwa, hook) => Object.fromEntries(peristiwa.map((p) => [p, { hooks: [hook] }]));
/** Aplikasi: tempat setelannya, tanda aplikasinya ada, dan hook yang dipasang. */
const APLIKASI = {
  claude: {
    berkas: (l) => path.join(l.rumah, ".claude", "settings.json"), ada: (l) => existsSync(path.join(l.rumah, ".claude")),
    // async: Claude tidak menunggu hook-nya. Interrupt (Esc) & SessionEnd harus langsung selesai sebelum Claude lanjut/keluar.
    hook: (l) => {
      const h = { type: "command", command: l.perintah("claude"), timeout: 10 };
      return { ...kelompok(["SessionStart", "UserPromptSubmit", "PreToolUse", "PostToolUse", "PostToolUseFailure", "PermissionRequest", "Notification",
        "PreCompact", "Stop", "StopFailure"], { ...h, async: true }), ...kelompok(["Interrupt", "SessionEnd"], { ...h, timeout: 3 }) };
    },
  },
  codex: {
    berkas: (l) => path.join(l.rumah, ".codex", "hooks.json"), ada: (l) => existsSync(path.join(l.rumah, ".codex")),
    hook: (l) => kelompok(["SessionStart", "UserPromptSubmit", "PreToolUse", "PostToolUse", "PermissionRequest", "PreCompact", "Stop", "Interrupt", "SessionEnd"],
      { type: "command", command: l.perintah("codex"), timeout: 5 }),
    pesan: "Codex hanya menjalankan hook yang sudah kamu setujui: buka Codex, ketik /hooks, lalu setujui hook teman-pet.",
  },
  gemini: {
    berkas: (l) => path.join(l.rumah, ".gemini", "settings.json"), ada: (l) => existsSync(path.join(l.rumah, ".gemini", "settings.json")),
    hook: (l) => kelompok(["SessionStart", "BeforeAgent", "BeforeTool", "AfterTool", "Notification", "PreCompress", "AfterAgent", "SessionEnd"],
      { type: "command", name: "teman-pet", command: l.perintah("gemini"), timeout: 5000 }),   // milidetik
  },
  cursor: {
    berkas: (l) => path.join(l.rumah, ".cursor", "hooks.json"), ada: (l) => existsSync(path.join(l.rumah, ".cursor")), datar: true,
    hook: (l) => Object.fromEntries(["sessionStart", "beforeSubmitPrompt", "preToolUse", "postToolUse", "postToolUseFailure", "preCompact", "stop", "sessionEnd"]
      .map((p) => [p, { command: l.perintah("cursor"), timeout: 5 }])),
  },
  antigravity: {   // bukan mengubah setelan: satu folder plugin milik kita sendiri
    folder: (l) => path.join(l.rumah, ".gemini", "config", "plugins", "teman-pet"),
    ada: (l) => ["config", "antigravity", "antigravity-cli", "antigravity-ide"].some((n) => existsSync(path.join(l.rumah, ".gemini", n))),
    pesan: "Tutup lalu buka lagi Antigravity supaya pluginnya terbaca.",
  },
};

const baca = (f) => {
  const t = readFileSync(f, "utf8").replace(/^\uFEFF/, "");
  const d = t.trim() ? JSON.parse(t) : {};
  if (!d || typeof d !== "object" || Array.isArray(d)) throw new Error("isinya bukan objek JSON");
  return d;
};
function tulis(f, d) {
  mkdirSync(path.dirname(f), { recursive: true });
  const t = `${f}.teman-pet.tmp`;
  writeFileSync(t, `${JSON.stringify(d, null, 2)}\n`);
  renameSync(t, f);
}
const milikKita = (h) => typeof h?.command === "string" && TANDA.test(h.command);

/** Buang hook kita dari setelan (hook lain tetap); kelompok & peristiwa yang jadi kosong ikut dibuang. */
function bersihkan(d, datar) {
  let ada = false;
  for (const [p, l] of Object.entries(d.hooks || {})) {
    if (!Array.isArray(l)) continue;
    const sisa = datar ? l.filter((h) => !milikKita(h)) : l.map((k) => (Array.isArray(k?.hooks) && k.hooks.some(milikKita)
      ? { ...k, hooks: k.hooks.filter((h) => !milikKita(h)) } : k)).filter((k) => !Array.isArray(k?.hooks) || k.hooks.length || !l.some((x) => x?.hooks?.some(milikKita)));
    if (JSON.stringify(sisa) !== JSON.stringify(l)) { ada = true; if (sisa.length) d.hooks[p] = sisa; else delete d.hooks[p]; }
  }
  if (ada && d.hooks && !Object.keys(d.hooks).length) delete d.hooks;
  return ada;
}
const terpasang = (d, datar) => Object.values(d.hooks || {}).some((l) => Array.isArray(l) && l.some((k) => (datar ? milikKita(k) : k?.hooks?.some?.(milikKita))));

/** Dipanggil pemasang, dan tiap aplikasi dibuka supaya salinannya ikut versi terbaru. */
export function salinKait(l = lingkungan()) {
  mkdirSync(path.dirname(l.kait), { recursive: true });
  for (const m of MODUL) copyFileSync(path.join(SINI, m), path.join(path.dirname(l.kait), m));
}

export function status(id, l = lingkungan()) {
  const a = APLIKASI[id];
  if (!a.ada(l)) return "tidak ada";
  if (a.folder) return existsSync(path.join(a.folder(l), "hooks.json")) ? "terpasang" : "belum";
  const f = a.berkas(l);
  if (!existsSync(f)) return "belum";
  try { return terpasang(baca(f), a.datar) ? "terpasang" : "belum"; } catch (e) { return `tak terbaca (${e.message})`; }
}

export function pasang(id, l = lingkungan()) {
  const a = APLIKASI[id];
  salinKait(l);
  if (a.folder) {
    const cmd = { type: "command", command: l.perintah(id), timeout: 2 }, alat = [{ matcher: "*", hooks: [cmd] }];
    tulis(path.join(a.folder(l), "plugin.json"), { $schema: "https://antigravity.google/schemas/v1/plugin.json", name: "teman-pet",
      displayName: "Teman Pet", version: "0.1.0", description: "Pet desktop yang bereaksi pada kerja agen. Hanya mengamati." });
    tulis(path.join(a.folder(l), "hooks.json"), { "teman-pet": { SessionStart: [cmd], PreInvocation: [cmd], PreToolUse: alat, PostToolUse: alat,
      PostInvocation: [cmd], Stop: [cmd] } });
    return a.pesan;
  }
  const f = a.berkas(l), ada = existsSync(f), d = ada ? baca(f) : {};
  if (ada && !existsSync(`${f}.sebelum-teman-pet`)) copyFileSync(f, `${f}.sebelum-teman-pet`);
  bersihkan(d, a.datar);   // pasang ulang = ganti, bukan dobel
  if (a.datar) d.version ??= 1;
  if (d.hooks === undefined) d.hooks = {};
  if (typeof d.hooks !== "object" || Array.isArray(d.hooks)) throw new Error("bagian hooks-nya bukan objek");
  for (const [p, h] of Object.entries(a.hook(l))) d.hooks[p] = [...(Array.isArray(d.hooks[p]) ? d.hooks[p] : []), h];
  tulis(f, d);
  return a.pesan;
}

export function lepas(id, l = lingkungan()) {
  const a = APLIKASI[id];
  if (a.folder) { const ada = existsSync(a.folder(l)); rmSync(a.folder(l), { recursive: true, force: true }); return ada; }
  const f = a.berkas(l);
  if (!existsSync(f)) return false;
  const d = baca(f);
  if (!bersihkan(d, a.datar)) return false;
  tulis(f, d);
  return true;
}
export const semuaStatus = (l = lingkungan()) => Object.fromEntries(Object.keys(APLIKASI).map((id) => [id, status(id, l)]));

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [aksi = "pasang", ...sisa] = process.argv.slice(2);
  const asing = sisa.filter((id) => !APLIKASI[id]);
  if (!["pasang", "lepas", "status"].includes(aksi) || asing.length) {
    console.error(`Pakai: node jembatan/pasang.mjs [pasang|lepas|status] [${Object.keys(APLIKASI).join(" ")}]`);
    process.exit(2);
  }
  const l = lingkungan();
  if (aksi === "pasang" && process.platform === "win32" && spawnSync("node", ["-v"]).status !== 0) {
    console.error("Node.js tidak ada di PATH, jadi hook-nya tidak akan jalan. Pasang Node.js dulu.");
    process.exit(1);
  }
  let gagal = 0;
  for (const id of sisa.length ? sisa : Object.keys(APLIKASI)) {
    const st = status(id, l);
    try {
      if (aksi === "status") console.log(`${AGEN[id].padEnd(12)} ${st}`);
      else if (aksi === "lepas") console.log(`${AGEN[id].padEnd(12)} ${lepas(id, l) ? "dilepas" : "memang tidak terpasang"}`);
      else if (st === "tidak ada" && !sisa.length) console.log(`${AGEN[id].padEnd(12)} tidak ada di komputer ini, dilewati`);
      else { const pesan = pasang(id, l); console.log(`${AGEN[id].padEnd(12)} terpasang${pesan ? `. ${pesan}` : ""}`); }
    } catch (e) { gagal++; console.log(`${AGEN[id].padEnd(12)} TIDAK diubah: ${e.message}`); }
  }
  process.exitCode = gagal ? 1 : 0;
}
