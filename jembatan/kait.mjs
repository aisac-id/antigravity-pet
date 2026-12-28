#!/usr/bin/env node
// Dipanggil aplikasi AI pada tiap peristiwa:  node kait.mjs --agen claude  (peristiwanya JSON di stdin).
// Hanya mengamati: tak mencetak apa pun, selalu keluar 0, jadi tak bisa menghalangi atau mengubah kerja AI-nya.
// Tanpa stdin juga bisa, untuk skrip sendiri:  node kait.mjs --agen codex --peristiwa PreToolUse --alat Edit --sesi skripku
import { readFileSync } from "node:fs";
import { AGEN, catat } from "./sesi.mjs";
import { pemakaian } from "./konteks.mjs";

try {
  const a = process.argv, opsi = (n) => { const i = a.indexOf(`--${n}`); return i > 0 ? a[i + 1] : undefined; };
  let p = {};
  if (opsi("peristiwa")) p = { hook_event_name: opsi("peristiwa"), tool_name: opsi("alat"), session_id: opsi("sesi") || "skrip", model: opsi("model") };
  else p = JSON.parse(readFileSync(0, "utf8").replace(/^\uFEFF/, ""));
  // Cursor juga menjalankan hook milik Claude Code: kenali dari isinya supaya tidak muncul sebagai Claude Code.
  const agen = p.cursor_version ? "cursor" : opsi("agen");
  if (AGEN[agen]) catat(p, agen, { tambahan: () => pemakaian(p, agen) });
} catch { /* diam: AI-nya harus tetap jalan */ }
process.exitCode = 0;
