import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { jenisAlat, langkah, perAgen, semuaSesi, tampilan } from "../jembatan/sesi.mjs";
import { konteksClaude, konteksDariHook, pakaiCodex } from "../jembatan/konteks.mjs";
import { lepas, lingkungan, pasang, semuaStatus } from "../jembatan/pasang.mjs";

const T0 = 1_800_000_000_000, KAIT = fileURLToPath(new URL("../jembatan/kait.mjs", import.meta.url));
const map = () => mkdtempSync(path.join(tmpdir(), "teman-pet-"));
/** Jalankan urutan [nama peristiwa, isi, detik] → sesi terakhir. */
function urutan(agen, daftar) {
  let s = null;
  for (const [hook_event_name, isi = {}, detik = 0] of daftar) { const b = langkah({ hook_event_name, ...isi }, agen, s, T0 + detik * 1000); if (b) s = b; }
  return s;
}
const lihat = (s, detik) => tampilan(s, T0 + detik * 1000);

test("nama alat dari lima aplikasi → jenis kerja", () => {
  const kasus = {
    baca: ["Read", "read_file", "read_many_files", "list_directory", "view_file", "list_dir", "LS"],
    cari: ["Grep", "Glob", "grep_search", "search_file_content", "glob", "find_by_name", "codebase_search", "ToolSearch"],
    tulis: ["Edit", "Write", "MultiEdit", "NotebookEdit", "apply_patch", "replace", "write_file", "write_to_file", "replace_file_content", "Delete"],
    terminal: ["Bash", "PowerShell", "Shell", "run_shell_command", "run_command", "exec_command", "KillShell"],
    jelajah: ["WebFetch", "WebSearch", "google_web_search", "web_fetch", "search_web", "browser_click_element", "mcp__github__list_issues", "mcp_github_list"],
    tim: ["Task", "Agent", "spawn_agent"],
    pikir: ["", undefined, "TodoWrite_x_plan", "update_plan"],
  };
  for (const [jenis, l] of Object.entries(kasus)) for (const n of l) if (n !== "TodoWrite_x_plan") assert.equal(jenisAlat(n), jenis, String(n));
});

test("satu giliran Claude Code dari prompt sampai selesai", () => {
  const awal = [["SessionStart"], ["UserPromptSubmit", { prompt: "rahasia" }, 1]];
  assert.equal(lihat(urutan("claude", awal), 2), "pikir");
  const kerja = [...awal, ["PreToolUse", { tool_name: "Edit", tool_input: { file_path: "/rahasia" } }, 3]];
  const s = urutan("claude", kerja);
  assert.equal(lihat(s, 4), "tulis");
  assert.ok(!JSON.stringify(s).includes("rahasia"), "isi prompt & argumen tidak disimpan");
  const usai = [...kerja, ["PostToolUse", { tool_name: "Edit" }, 5]];
  assert.equal(lihat(urutan("claude", usai), 6), "tulis", "pose tidak langsung hilang");
  assert.equal(lihat(urutan("claude", usai), 10), "pikir");
  const tamat = urutan("claude", [...usai, ["Stop", {}, 20], ["PostToolUse", { tool_name: "Edit" }, 21]]);
  assert.equal(lihat(tamat, 22), "selesai", "hook yang telat tidak menghidupkan lagi giliran");
  assert.deepEqual(tamat.hasil, { ms: 19000, langkah: 1, besar: false });
  assert.equal(lihat(tamat, 40), "santai");
});

test("izin, galat, pembatalan, dan kuota habis", () => {
  const p = [["UserPromptSubmit"], ["PreToolUse", { tool_name: "Bash" }, 1]];
  assert.equal(lihat(urutan("claude", [...p, ["Notification", { notification_type: "permission_prompt" }, 2]]), 600), "tunggu");
  assert.equal(urutan("claude", [["Notification", { notification_type: "idle_prompt" }]]), null);
  assert.equal(lihat(urutan("claude", [...p, ["PermissionRequest", {}, 2], ["PostToolUse", {}, 9]]), 10), "terminal");
  const galat = urutan("claude", [...p, ["PostToolUseFailure", { error: "x" }, 2]]);
  assert.equal(lihat(galat, 3), "galat");
  assert.equal(lihat(galat, 8), "pikir", "kerja berlanjut sesudah galat");
  assert.equal(lihat(urutan("claude", [...p, ["PostToolUseFailure", { is_interrupt: true }, 2]]), 3), "terminal");
  assert.equal(lihat(urutan("claude", [...p, ["StopFailure", { error: "rate_limit" }, 2]]), 3), "lelah");
  assert.equal(lihat(urutan("claude", [...p, ["StopFailure", { error: "server_error" }, 2]]), 3), "mogok");
  for (const a of ["claude", "codex"]) assert.equal(lihat(urutan(a, [...p, ["Interrupt", {}, 2], ["PostToolUse", {}, 3]]), 4), "santai", "Esc");
});

test("Gemini CLI, Cursor, dan Antigravity memakai nama peristiwanya sendiri", () => {
  assert.equal(lihat(urutan("gemini", [["BeforeAgent"], ["BeforeTool", { tool_name: "run_shell_command" }, 1]]), 2), "terminal");
  assert.equal(lihat(urutan("gemini", [["BeforeAgent"], ["AfterTool", { tool_name: "read_file", tool_response: { error: "x" } }, 1]]), 2), "galat");
  assert.equal(lihat(urutan("gemini", [["BeforeAgent"], ["Notification", { notification_type: "ToolPermission" }, 1]]), 2), "tunggu");
  assert.equal(lihat(urutan("gemini", [["BeforeAgent"], ["AfterAgent", {}, 5]]), 6), "selesai");
  assert.equal(lihat(urutan("cursor", [["beforeSubmitPrompt"], ["preToolUse", { tool_name: "Grep" }, 1]]), 2), "cari");
  assert.equal(lihat(urutan("cursor", [["beforeSubmitPrompt"], ["stop", { status: "aborted" }, 3]]), 4), "santai");
  assert.equal(lihat(urutan("cursor", [["beforeSubmitPrompt"], ["stop", { status: "error" }, 3]]), 4), "mogok");
  const ag = (n, x = {}, d = 0) => [undefined, { hookEventName: n, ...x }, d];
  const kerja = [ag("PreInvocation", { modelName: "gemini-3-pro" }), ag("PreToolUse", { toolCall: { name: "write_to_file" } }, 1), ag("PostToolUse", {}, 2), ag("PreInvocation", {}, 3)];
  assert.equal(lihat(urutan("antigravity", kerja), 4), "tulis", "memanggil model lagi tidak menimpa pose kerja");
  assert.equal(urutan("antigravity", kerja).model, "gemini-3-pro");
  assert.equal(lihat(urutan("antigravity", [...kerja, ag("PostToolUse", { exitCode: 1 }, 5)]), 6), "galat");
  assert.equal(lihat(urutan("antigravity", [...kerja, ag("Stop", { terminationReason: "NO_TOOL_CALL" }, 5)]), 6), "selesai");
  assert.equal(lihat(urutan("antigravity", [...kerja, ag("Stop", { terminationReason: "EXECUTOR_TERMINATION_REASON_USER_CANCELED" }, 5)]), 6), "santai");
});

test("aplikasi yang mati tanpa pamit tidak membuat pet bekerja selamanya", () => {
  assert.equal(lihat(urutan("claude", [["UserPromptSubmit"]]), 6 * 60), "santai");
  const s = urutan("claude", [["PreToolUse", { tool_name: "Bash" }]]);
  assert.equal(lihat(s, 15 * 60), "terminal", "build yang lama tetap dianggap jalan");
  assert.equal(lihat(s, 21 * 60), "santai");
});

test("banyak sesi: yang butuh kamu didahulukan, sesi kerja dihitung", () => {
  const a = urutan("claude", [["PreToolUse", { tool_name: "Edit" }]]), b = urutan("claude", [["PermissionRequest"]]), c = urutan("codex", [["UserPromptSubmit"]]);
  const h = perAgen([a, b, c], T0 + 1000);
  assert.deepEqual(h.map((x) => [x.agen, x.keadaan, x.sibuk]), [["claude", "tunggu", 2], ["codex", "pikir", 1]]);
});

test("angka konteks & kuota", () => {
  const f = path.join(map(), "a.jsonl");
  writeFileSync(f, [{ type: "assistant", message: { usage: { input_tokens: 2, cache_read_input_tokens: 90000, cache_creation_input_tokens: 8, output_tokens: 9990 } } },
    { type: "assistant", isSidechain: true, message: { usage: { input_tokens: 5 } } }, { type: "user" }].map((x) => JSON.stringify(x)).join("\n"));
  assert.deepEqual(konteksClaude(f), { terpakai: 100000, batas: 200000, persen: 50, kira: true });
  assert.equal(konteksDariHook({ context_window: { context_window_size: 1000000, used_percentage: 25 } }).persen, 25);
  assert.equal(konteksDariHook({}), null);
  writeFileSync(f, JSON.stringify({ type: "event_msg", payload: { type: "token_count", info: { last_token_usage: { total_tokens: 129000 }, model_context_window: 258000 },
    rate_limits: { primary: { used_percent: 41.6, window_minutes: 300, resets_at: 1800000000 }, secondary: { used_percent: 12, window_minutes: 10080 } } } }));
  const c = pakaiCodex(f);
  assert.equal(c.konteks.persen, 50);
  assert.deepEqual(c.kuota.map((k) => [k.persen, k.menit]), [[42, 300], [12, 10080]]);
});

test("kait.mjs: diam, selalu keluar 0, dan tahan hook yang bersamaan", async () => {
  const data = map(), env = { ...process.env, TEMAN_PET_DATA: data };
  const kirim = (isi, agen = "claude") => execFileSync(process.execPath, [KAIT, "--agen", agen], { input: isi, env }).toString();
  assert.equal(kirim("bukan json"), "");
  assert.equal(kirim(JSON.stringify({ session_id: "s", hook_event_name: "UserPromptSubmit", prompt: "RAHASIA" })), "");
  await Promise.all(Array.from({ length: 12 }, () => new Promise((ok) => {
    const c = spawn(process.execPath, [KAIT, "--agen", "claude"], { env });
    c.on("exit", ok); c.stdin.end(JSON.stringify({ session_id: "s", hook_event_name: "PreToolUse", tool_name: "Read" }));
  })));
  const folder = path.join(data, "sesi"), [s] = semuaSesi({ folder });
  assert.equal(s.langkah, 12, "tidak ada langkah yang hilang");
  assert.ok(!readFileSync(path.join(folder, readdirSync(folder)[0]), "utf8").includes("RAHASIA"));
  kirim(JSON.stringify({ session_id: "c", hook_event_name: "PreToolUse", tool_name: "Read", cursor_version: "3" }));
  assert.ok(semuaSesi({ folder }).some((x) => x.agen === "cursor"), "hook Claude yang dijalankan Cursor dikenali");
  kirim(JSON.stringify({ session_id: "s", hook_event_name: "SessionEnd" }));
  assert.deepEqual(semuaSesi({ folder }).map((x) => x.agen), ["cursor"]);
});

test("pemasang: hook lain utuh, tidak dobel, bisa dilepas, berkas rusak tidak disentuh", () => {
  const rumah = map(), l = lingkungan({ rumah });
  for (const f of [".claude", ".codex", ".cursor", ".gemini/config"]) mkdirSync(path.join(rumah, f), { recursive: true });
  const claude = path.join(rumah, ".claude/settings.json"), gemini = path.join(rumah, ".gemini/settings.json");
  const asli = { model: "opus", hooks: { Stop: [{ hooks: [{ type: "command", command: "echo punyaku" }] }], PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "cek" }] }] } };
  writeFileSync(claude, JSON.stringify(asli));
  writeFileSync(gemini, "{ // komentar\n}");
  for (const id of ["claude", "codex", "cursor", "antigravity"]) { pasang(id, l); pasang(id, l); }
  assert.throws(() => pasang("gemini", l));
  assert.equal(readFileSync(gemini, "utf8"), "{ // komentar\n}");
  const d = JSON.parse(readFileSync(claude, "utf8"));
  assert.equal(d.hooks.Stop.length, 2);
  assert.deepEqual(d.hooks.Stop[0], asli.hooks.Stop[0]);
  assert.deepEqual(JSON.parse(readFileSync(`${claude}.sebelum-teman-pet`, "utf8")), asli);
  assert.equal(semuaStatus(l).claude, "terpasang");
  assert.ok(d.hooks.Stop[1].hooks[0].async && !d.hooks.Interrupt[0].hooks[0].async);
  // perintah yang tertulis benar-benar jalan
  const kode = JSON.parse(readFileSync(path.join(rumah, ".codex/hooks.json"), "utf8")).hooks.PreToolUse[0].hooks[0].command;
  execFileSync("sh", ["-c", kode], { input: JSON.stringify({ session_id: "z", hook_event_name: "PreToolUse", tool_name: "Bash" }), env: { ...process.env, HOME: rumah, USERPROFILE: rumah, TEMAN_PET_DATA: "" } });
  assert.equal(semuaSesi({ folder: path.join(rumah, ".teman-pet/sesi") })[0].kerja, "terminal");
  for (const id of ["claude", "codex", "cursor", "antigravity"]) assert.equal(lepas(id, l), true, id);
  assert.deepEqual(JSON.parse(readFileSync(claude, "utf8")), asli);
  assert.equal(existsSync(path.join(rumah, ".gemini/config/plugins/teman-pet")), false);
});
