// Ganti warna baju (palette swap): warna utama kainnya dipindah ke warna pilihan; bayangan, kilau, garis, kulit & warna aksen tetap.
// Hitungannya di OKLab: "kurva bayangan" satu warna kain = garis dari hitam lewat warna itu ke putih.
import type { Rig } from "./chibi";
import { keKanvas, keUrl } from "./gambar";

type Lab = [number, number, number];
const linear = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const gamma = (v: number) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const klem = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const halus = (a: number, b: number, v: number) => { const t = klem((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export function keLab(r: number, g: number, b: number): Lab {
  const R = linear[r], G = linear[g], B = linear[b];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B), m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B),
    s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function keRgb(L: number, a: number, b: number): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [gamma(klem(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)), gamma(klem(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)), gamma(klem(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s))];
}
export const dariHex = (h: string): Lab => { const n = parseInt(h.slice(1), 16); return keLab(n >> 16, (n >> 8) & 255, n & 255); };

/** Seberapa pekat warna kain M pada kecerahan L di kurva bayangannya. */
const pekat = (M: Lab, L: number) => (L <= M[0] ? L / Math.max(0.02, M[0]) : (1 - L) / Math.max(0.02, 1 - M[0]));
/** 0..1: seberapa yakin piksel ini kain berwarna M (bukan kulit, garis, atau aksen). */
function anggota(M: Lab, L: number, a: number, b: number) {
  const k = pekat(M, L), warna = Math.hypot(M[1], M[2]), jarak = Math.hypot(a - M[1] * k, b - M[2] * k);
  const pucat = halus(0.78, 0.88, M[0]) * (1 - halus(0.05, 0.08, warna));   // bayangan kain putih sering dilukis lavender atau merah muda
  const w = 1 - halus(0.024 + warna * 0.2 + pucat * 0.024, 0.046 + warna * 0.38 + pucat * 0.044, jarak);
  // kain pucat: garis & kain gelap bukan bayangannya. Kain gelap: kain terang bukan kilaunya.
  return w * halus(M[0] * 0.42, M[0] * 0.62, L) * (1 - halus(M[0] + 0.2 + warna * 0.4, M[0] + 0.34 + warna * 0.5, L));
}
/** 0..1: warna kulit (jingga pucat). Selalu dilindungi, kecuali kainnya sendiri terang & sewarna kulit. */
function kulit(L: number, a: number, b: number) {
  const c = Math.hypot(a, b), h = Math.atan2(b, a) * 57.3;
  return halus(0.6, 0.68, L) * halus(0.014, 0.022, c) * (1 - halus(0.105, 0.125, c)) * halus(8, 18, h) * (1 - halus(74, 84, h));
}

/** Warna kain terluas dari contoh piksel [L, a, b, …]. */
export function warnaUtama(contoh: Lab[]): Lab {
  const kain = contoh.filter(([L, a, b]) => L > 0.2 && kulit(L, a, b) < 0.4), wadah = new Map<string, { n: number; s: Lab }>();
  for (const p of kain) {
    const k = p.map((v, i) => Math.round(v / (i ? 0.035 : 0.09))).join(), w = wadah.get(k) || { n: 0, s: [0, 0, 0] as Lab };
    w.n++; p.forEach((v, i) => { w.s[i] += v; }); wadah.set(k, w);
  }
  let pilih: Lab = [0.5, 0, 0], nilai = -1;
  for (const { n, s } of [...wadah.values()].sort((x, y) => y.n - x.n).slice(0, 14)) {
    const M = s.map((v) => v / n) as Lab, luas = kain.reduce((t, p) => t + anggota(M, ...p), 0) * (1 + Math.min(0.5, Math.hypot(M[1], M[2]) * 3));
    if (luas > nilai) { nilai = luas; pilih = M; }
  }
  // kain pucat: yang dipakai warna di tempat terangnya, supaya hasilnya tidak ikut pucat
  if (pilih[0] > 0.62) {
    const anak = kain.filter((p) => anggota(pilih, ...p) > 0.5).sort((x, y) => x[0] - y[0]), atas = anak.slice(Math.floor(anak.length * 0.6), Math.ceil(anak.length * 0.95));
    if (atas.length > 20) pilih = [0, 1, 2].map((i) => atas.reduce((t, p) => t + p[i], 0) / atas.length) as Lab;
  }
  return pilih;
}

/** Rata-rata kotak (jari-jari r) dari v berbobot n, lewat dua sapuan. */
function ratakan(v: Float32Array, n: Float32Array, w: number, h: number, r: number) {
  const sapu = (m: Float32Array, len: number, baris: number, maju: number, turun: number) => {
    const o = new Float32Array(m.length);
    for (let j = 0; j < baris; j++) {
      let t = 0; const at = j * turun;
      for (let i = -r; i < len; i++) { if (i + r < len) t += m[at + (i + r) * maju]; if (i - r - 1 >= 0) t -= m[at + (i - r - 1) * maju]; if (i >= 0) o[at + i * maju] = t; }
    }
    return o;
  };
  const dua = (m: Float32Array) => sapu(sapu(m, w, h, 1, w), h, w, w, 1), x = dua(v), y = dua(n);
  return x.map((q, i) => (y[i] > 0.01 ? q / y[i] : 0));
}
/** Peta kulit 0..1. Kulit pucat & kain putih mirip bila dilihat per piksel, jadi tetangganya ikut menentukan. */
function petaKulit(d: Uint8ClampedArray, w: number, r: number) {
  const n = d.length / 4, yakin = new Float32Array(n), isi = new Float32Array(n), mungkin = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (d[i * 4 + 3] < 3) continue;
    const [L, a, b] = keLab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]), c = Math.hypot(a, b);
    isi[i] = d[i * 4 + 3] / 255; yakin[i] = kulit(L, a, b) * isi[i];
    mungkin[i] = halus(0.5, 0.6, L) * (c < 0.022 ? 1 : a > -0.004 && b > -0.012 && c < 0.12 ? 1 : 0);
  }
  const sekitar = ratakan(yakin, isi, w, n / w, r);
  return yakin.map((k, i) => (isi[i] ? Math.max((k / isi[i]) * halus(0.06, 0.2, sekitar[i]), mungkin[i] * halus(0.3, 0.5, sekitar[i])) : 0));
}

/** Mewarnai piksel RGBA di tempat. `jari` > 0: warna kulit dibiarkan, dinilai dengan tetangga sejauh itu. */
export function warnai(d: Uint8ClampedArray, lebar: number, M: Lab, T: Lab, jari: number) {
  const lindung = jari > 0 && kulit(...M) < 0.5 ? petaKulit(d, lebar, jari) : null;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 3) continue;
    const [L, a, b] = keLab(d[i], d[i + 1], d[i + 2]), w = anggota(M, L, a, b) * (1 - (lindung?.[i >> 2] || 0));
    if (w < 0.01) continue;
    const k = pekat(M, L), Lt = L <= M[0] ? (L / Math.max(0.02, M[0])) * T[0] : T[0] + (L - M[0]) * Math.min(1.15, (0.85 * (1 - T[0])) / Math.max(0.02, 1 - M[0])), kt = pekat(T, Lt);
    const [r, g, u] = keRgb(Lt, T[1] * kt + (a - M[1] * k) * 0.4, T[2] * kt + (b - M[2] * k) * 0.4);
    d[i] += (r - d[i]) * w; d[i + 1] += (g - d[i + 1]) * w; d[i + 2] += (u - d[i + 2]) * w;
  }
}

/** Rig dengan baju berwarna lain. `utama` (hex) dari kostum.json; tanpa itu dicari sendiri. `krem`: kainnya sewarna kulit, jadi kulit tidak dilindungi. `kecuali`: daerah (letak kanvas rig) yang dibiarkan. */
export async function gantiWarna(rig: Rig, sasaran: string, utama?: string, krem = false, kecuali: [number, number][][] = []): Promise<Rig> {
  const wajah = rig.parts.find((q) => q.id === "face_base")!.bounds, dagu = wajah.y + wajah.h, contoh: Lab[] = [], isi = new Map<string, { k: OffscreenCanvas; d: ImageData }>();
  const kain = rig.parts.filter((q) => q.visible !== false && (q.group === "body" || (q.group === "accessory" && q.bounds.y + q.bounds.h / 2 > dagu)));
  for (const [i, { k, c }] of (await Promise.all(kain.map((q) => keKanvas(q.src)))).entries()) {
    const d = c.getImageData(0, 0, k.width, k.height);
    isi.set(kain[i].id, { k, d });
    if (!utama) for (let y = 3; y < k.height; y += 9) for (let x = 3; x < k.width; x += 9) { const n = (y * k.width + x) * 4; if (d.data[n + 3] > 200) contoh.push(keLab(d.data[n], d.data[n + 1], d.data[n + 2])); }
  }
  const M = utama ? dariHex(utama) : warnaUtama(contoh), T = dariHex(sasaran), src = new Map<string, string>();
  for (const [id, { k, d }] of isi) {
    const b = rig.parts.find((q) => q.id === id)!.bounds, c = k.getContext("2d")!, asli = kecuali.length ? await createImageBitmap(d) : null;
    warnai(d.data, k.width, M, T, krem ? 0 : Math.round((k.width / b.w) * rig.canvasWidth / 140));
    if (asli) {
      c.putImageData(d, 0, 0);
      c.beginPath();
      for (const daerah of kecuali) { daerah.forEach(([x, y], i) => c[i ? "lineTo" : "moveTo"](((x - b.x) * k.width) / b.w, ((y - b.y) * k.height) / b.h)); c.closePath(); }
      c.clip(); c.clearRect(0, 0, k.width, k.height); c.drawImage(asli, 0, 0); asli.close();
    }
    src.set(id, keUrl(asli ? c.getImageData(0, 0, k.width, k.height) : d));
  }
  return { ...rig, parts: rig.parts.map((q) => (src.has(q.id) ? { ...q, src: src.get(q.id)! } : q)) };
}
