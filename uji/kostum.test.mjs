import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { daftarKostum } from "../alat/studio.mjs";

const keluar = path.join(mkdtempSync(path.join(tmpdir(), "teman-pet-")), "kostum.mjs");
await build({ entryPoints: [fileURLToPath(new URL("../src/kostum.ts", import.meta.url))], outfile: keluar, format: "esm", bundle: true, logLevel: "error" });
const { pakaiKostum } = await import(keluar);

const bagian = (id, group, zIndex, x, y, w, h, lain) => ({ id, group, zIndex, visible: true, bounds: { x, y, w, h }, pivot: [x + w / 2, y], src: `${id}.png`, ...lain });
/** Tokoh contoh: wajah setinggi 250 di tengah x, dagu di `dagu`, leher & bahu di bawahnya. `miring` memutar garis mata. */
function tokoh({ x = 400, dagu = 300, jarak = 80, miring = 0 } = {}) {
  const r = (miring * Math.PI) / 180, y = dagu - jarak * 1.25 * Math.cos(r), mx = x + jarak * 1.25 * Math.sin(r), dx = (jarak / 2) * Math.cos(r), dy = (jarak / 2) * Math.sin(r), w = jarak * 2.34;
  return { canvasWidth: 800, canvasHeight: 1200, headPivot: [x, dagu - 20], neckPivot: [x, dagu - 16], eyeLCenter: [mx + dx, y + dy], eyeRCenter: [mx - dx, y - dy], mouthCenter: [x, dagu - 40],
    parts: [bagian("back_hair", "hair", 1, x - 120, 40, 240, 500), bagian("cape", "body", 0, x - 200, dagu, 400, 600), bagian("body_inner", "body", 2, x - 130, dagu - 40, 260, 800),
      bagian("face_base", "head", 3, x - w / 2, dagu - 250, w, 250), bagian("hair_bangs", "hair", 5, x - 100, 40, 200, 150), bagian("arm_depan", "body", 6, x - 100, dagu + 60, 60, 200),
      bagian("hat", "accessory", 7, x - 90, 10, 180, 60), bagian("belt", "accessory", 2.5, x - 60, dagu + 250, 120, 30), bagian("body_gestur_x", "body", 8, 0, 0, 10, 10)] };
}
const cari = (r, id) => r.parts.find((q) => q.id === id);

test("kostum: pangkal leher & lebar bahu bertemu, urutan lapisan benar", () => {
  const kepala = tokoh(), badan = tokoh({ x: 350, dagu: 200, jarak: 40 });
  const j = pakaiKostum(kepala, badan, { id: "b", leher: [350, 223], bahu: 126 }), s = cari(j, "body_inner").bounds.w / 260, geser = cari(j, "face_base").bounds.x - cari(kepala, "face_base").bounds.x;
  assert.ok(Math.abs(s - 2) < 0.02, `skala ${s}`);                                      // wajah 2× lebih besar → badan 2×
  const b = cari(j, "body_inner").bounds, lx = b.x + (350 - 220) * s - geser, ly = b.y + (223 - 160) * s;
  assert.ok(Math.abs(lx - 400) < 1 && Math.abs(ly - (300 + 0.58 * 80)) < 1.5, `leher di ${lx},${ly}`);
  assert.deepEqual(j.parts.map((q) => q.id), ["cape", "back_hair", "body_inner", "belt", "face_base", "hair_bangs", "hat", "arm_depan"]);
  assert.equal(j.miring, 0);
  assert.ok(j.parts.every((q) => q.bounds.x >= 0 && q.bounds.y >= 0));
});

test("kostum: kepala yang aslinya miring ditegakkan, lalu mengikuti pose bajunya", () => {
  const badan = tokoh();
  const tegak = pakaiKostum(tokoh({ miring: -20 }), badan, { id: "b", leher: [400, 346], bahu: 252 }), ikut = pakaiKostum(tokoh({ miring: -20 }), badan, { id: "b", leher: [400, 346], bahu: 252, miring: -9 });
  assert.ok(Math.abs(tegak.miring * 0.78 - 20) < 0.1);
  assert.ok(Math.abs(ikut.miring * 0.78 - 11) < 0.1);
});

test("lemari kostum: hanya paket yang ada, tanpa kostum.json tetap jalan", () => {
  const studio = mkdtempSync(path.join(tmpdir(), "teman-pet-")), dari = path.join(studio, "src/characters");
  assert.deepEqual(daftarKostum(studio, []).isi, []);
  mkdirSync(dari, { recursive: true });
  writeFileSync(path.join(dari, "kostum.json"), JSON.stringify({ tanpa: ["c"], kostum: [{ dari: "a", leher: [1, 2], bahu: 9 }, { dari: "hilang", leher: [1, 2], bahu: 9 }, { dari: "b" }] }));
  const l = daftarKostum(studio, [{ id: "a" }, { id: "b" }]);
  assert.deepEqual(l.isi.map((k) => k.dari), ["a"]);
  assert.ok(l.tanpa.has("c"));
});
