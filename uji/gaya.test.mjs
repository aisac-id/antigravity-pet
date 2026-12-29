import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { POSE, WARNA_BAJU } from "../app/pilihan.js";

const muat = async (n) => {
  const f = path.join(mkdtempSync(path.join(tmpdir(), "teman-pet-")), `${n}.mjs`);
  await build({ entryPoints: [fileURLToPath(new URL(`../src/${n}.ts`, import.meta.url))], outfile: f, format: "esm", bundle: true, logLevel: "error" });
  return import(f);
};
const { tekuk, lapangkan, POSE_LENGAN } = await muat("pose"), { warnai, warnaUtama, keLab, dariHex } = await muat("warna"), { bmp } = await muat("gambar");

/** Lengan contoh: batang tegak 20×200; telapaknya (20 px terbawah) merah. */
function batang() {
  const width = 60, height = 220, data = new Uint8ClampedArray(width * height * 4);
  for (let y = 10; y < 210; y++) for (let x = 20; x < 40; x++) data.set(y >= 190 ? [255, 0, 0, 255] : [40, 60, 160, 255], (y * width + x) * 4);
  return { data, width, height };
}
const titik = [[30, 20], [30, 110], [30, 200]];
const pusat = (g, uji) => { let n = 0, X = 0, Y = 0; for (let i = 0; i < g.data.length; i += 4) if (g.data[i + 3] > 128 && uji(g.data[i], g.data[i + 2])) { n++; X += (i / 4) % g.width + g.x; Y += Math.floor(i / 4 / g.width) + g.y; } return { n, x: X / n, y: Y / n }; };

test("pose: panjang lengan tetap, telapak sampai di arah yang diminta", () => {
  for (const sisi of [1, -1]) for (const arah of [[0, 0], [90, 90], [84, 150], [48, -52], [112, 152]]) {
    const g = tekuk(batang(), titik, arah, sisi), t = pusat(g, (r, b) => r > 200 && b < 60), r = arah.map((d) => (d * Math.PI) / 180);
    const x = 30 + sisi * (90 * Math.sin(r[0]) + 90 * Math.sin(r[1])), y = 20 + 90 * Math.cos(r[0]) + 90 * Math.cos(r[1]);
    assert.ok(Math.hypot(t.x - x, t.y - y) < 3, `${sisi} ${arah}: telapak di ${t.x.toFixed(1)},${t.y.toFixed(1)} seharusnya ${x.toFixed(1)},${y.toFixed(1)}`);
    const luas = pusat(g, () => true).n;
    assert.ok(luas > 4000 * 0.93 && luas < 4000 * 1.07, `${arah}: luas ${luas}`);   // tidak melar, tidak menipis
  }
});

test("pose: tiap pose di menu punya gambarnya, kanvas dilebarkan sampai muat", () => {
  assert.deepEqual(Object.keys(POSE).sort(), Object.keys(POSE_LENGAN).sort());
  const q = (id, x, y, w, h) => ({ id, bounds: { x, y, w, h }, pivot: [x, y] });
  const r = lapangkan({ canvasWidth: 400, canvasHeight: 600, headPivot: [200, 200], neckPivot: [200, 220], eyeLCenter: [220, 150], eyeRCenter: [180, 150], mouthCenter: [200, 190], parts: [q("face_base", 150, 80, 100, 120), q("body_pose_hore_0_R", -60, -20, 100, 200), q("body_pose_hore_0_L", 380, 0, 90, 200)] });
  assert.ok(r.parts.every((p) => p.bounds.x >= 0 && p.bounds.y >= 0 && p.bounds.x + p.bounds.w <= r.canvasWidth));
  assert.deepEqual([r.headPivot, r.parts[0].bounds.x, r.canvasHeight], [[260, 220], 210, 620]);
});

test("warna: kain berganti warna; kulit, garis, dan warna aksen tetap", () => {
  const biru = [51, 54, 90], gelap = [30, 32, 54], kulit = [250, 222, 205], garis = [12, 12, 14], emas = [226, 180, 70], w = 40, baris = [biru, biru, gelap, kulit, garis, emas], d = new Uint8ClampedArray(w * 60 * 4);
  for (let y = 0; y < 60; y++) for (let x = 0; x < w; x++) d.set([...baris[Math.floor(y / 10)], 255], (y * w + x) * 4);
  const contoh = []; for (let i = 0; i < d.length; i += 4) contoh.push(keLab(d[i], d[i + 1], d[i + 2]));
  warnai(d, w, warnaUtama(contoh), dariHex(WARNA_BAJU.merah[1]), 3);
  const di = (y) => [...d.slice((y * w + 20) * 4, (y * w + 20) * 4 + 3)], dekat = (p, q) => Math.max(...p.map((v, i) => Math.abs(v - q[i]))) <= 4;
  assert.ok(di(5)[0] > 150 && di(5)[0] > di(5)[2] * 2, `kain ${di(5)}`);
  assert.ok(di(25)[0] < di(5)[0] && di(25)[0] > di(25)[2] * 1.8, `bayangan ${di(25)}`);
  assert.ok(dekat(di(35), kulit) && dekat(di(45), garis) && dekat(di(55), emas), `${di(35)} | ${di(45)} | ${di(55)}`);
});

test("warna: kulit pucat di samping kain putih tidak ikut berubah", () => {
  const w = 60, d = new Uint8ClampedArray(w * 40 * 4);
  for (let y = 0; y < 40; y++) for (let x = 0; x < w; x++) d.set([...(x < 30 ? [246, 245, 250] : (x + y) % 5 ? [253, 236, 226] : [254, 250, 248]), 255], (y * w + x) * 4);   // kulit dengan kilau nyaris putih
  warnai(d, w, dariHex("#f6f5fa"), dariHex(WARNA_BAJU.hitam[1]), 4);
  for (let y = 5; y < 35; y++) { assert.ok(d[(y * w + 12) * 4] < 70); for (let x = 36; x < 56; x++) assert.ok(d[(y * w + x) * 4] > 240, `bintik di ${x},${y}`); }
});

test("gambar: berkas bitmap di memori sesuai aturan BMP dan isinya utuh", () => {
  const data = Uint8ClampedArray.from({ length: 3 * 2 * 4 }, (_, i) => i * 9), [kepala, isi] = bmp({ data, width: 3, height: 2 }), v = new DataView(kepala);
  assert.equal(String.fromCharCode(v.getUint8(0), v.getUint8(1)), "BM");
  assert.deepEqual([v.getUint32(2, true), v.getUint32(10, true), v.getInt32(18, true), v.getInt32(22, true), v.getUint16(28, true)], [122 + 24, kepala.byteLength, 3, -2, 32]);
  assert.deepEqual([...isi], [...data]);
});
