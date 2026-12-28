// Folder studio LangCore di komputer ini: asal mesin gambar dan semua tokohnya.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bacaJson, DATA } from "../jembatan/sesi.mjs";

const AKAR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const benar = (f) => f && existsSync(path.join(f, "src/characters")) && existsSync(path.join(f, "public"));

/** TEMAN_STUDIO, lalu "studio" di setelan, lalu folder tetangga proyek ini, lalu D:/AI. null = tidak ketemu. */
export function cariStudio() {
  const tetangga = (n) => path.join(AKAR, "..", n);
  return [process.env.TEMAN_STUDIO, bacaJson(path.join(DATA, "setelan.json"), {}).studio, tetangga("langcore-live2d-studio"),
    "D:/AI/langcore-live2d-studio"].find(benar) || null;
}

/** Semua tokoh yang gambarnya ada. Kelompok menu = awalan nama folder yang dipakai tiga tokoh atau lebih. */
export function daftarTokoh(studio) {
  const dari = path.join(studio, "src/characters"), umum = path.join(studio, "public"), hasil = [];
  for (const d of readdirSync(dari, { withFileTypes: true })) {
    if (!d.isDirectory() || !/^[\w-]+$/.test(d.name)) continue;
    const p = bacaJson(path.join(dari, d.name, "pack.json"));
    if (!p) continue;
    const biasa = path.join(umum, "characters", d.name), khusus = p.assetBase ? path.join(umum, p.assetBase) : biasa;
    const folder = khusus.startsWith(umum + path.sep) ? khusus : biasa;
    if (!existsSync(path.join(folder, "rig.json"))) continue;
    hasil.push({ id: d.name, label: p.i18n?.en?.name || d.name, folder, render: p.render || {}, urut: p.order ?? 999, awalan: d.name.split("-")[0].replace(/\d+$/, "") });
  }
  const jumlah = {};
  for (const t of hasil) jumlah[t.awalan] = (jumlah[t.awalan] || 0) + 1;
  const besar = (s) => s[0].toUpperCase() + s.slice(1);
  for (const t of hasil) t.kelompok = jumlah[t.awalan] >= 3 ? ({ ai: "AI Girls", kar: "Koleksi" }[t.awalan] || besar(t.awalan)) : "Lainnya";
  return hasil.sort((a, b) => a.urut - b.urut || a.label.localeCompare(b.label));
}

/** Alasan studio belum bisa dipakai membundel, atau null. */
export function kurangStudio(studio) {
  const pasang = `Jalankan di ${studio}:  npx pnpm@12.8.1 install`, mesin = path.join(studio, "node_modules/banana-live2d-player/dist/index.js");
  if (!existsSync(mesin)) return `Mesin gambar belum terpasang di studio. ${pasang}`;
  if (!readFileSync(mesin, "utf8").includes("heldAtY")) return `Mesin gambar di studio versi lama atau tanpa tambalan. Perbarui studio (git pull), lalu pasang ulang. ${pasang}`;
  if (!existsSync(path.join(studio, "src/characters/ekspresiGlobal.ts"))) return `Studio belum punya ekspresi global. Perbarui dulu (git pull). ${pasang}`;
  return null;
}
