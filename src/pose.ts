// Pose lengan: gambar lengan yang menggantung ditekuk pada bahu & siku saja (dua tulang), jadi panjangnya tidak melar.
// Tiap pose menjadi bagian rig sendiri yang disembunyikan, lalu ditampilkan bergantian dengan lengan aslinya.
import type { Rig } from "./chibi";
import { keKanvas, keUrl } from "./gambar";

type Titik = [number, number];
/** Titik bahu, siku, ujung tangan (piksel paket). R = tangan kanan tokoh, di kiri layar. `buang`: daerah gambar lengan yang sebenarnya
 *  milik badan (sisa tepi sweter); dihapus hanya saat berpose. */
export type Lengan = Partial<Record<"L" | "R", [Titik, Titik, Titik]>> & { buang?: Titik[][] };
type Gambar = { data: Uint8ClampedArray; width: number; height: number };
const RAD = Math.PI / 180;

/** Arah [lengan atas, lengan bawah] dalam derajat: 0 = lurus ke bawah, 90 = mendatar menjauhi badan, 180 = ke atas. */
const DADAH: Titik[] = [-16, -8, 0, 8, 16].map((d) => [74 + d * 0.15, 150 + d]);
export const POSE_LENGAN: Record<string, Partial<Record<"L" | "R", Titik[]>>> = {
  dadah: { R: DADAH },
  hore: { R: [[112, 152]], L: [[112, 152]] },
  rentang: { R: [[84, 92]], L: [[84, 92]] },
  pinggang: { R: [[48, -52]], L: [[48, -52]] },
  belakang: { R: [[17, -34]], L: [[17, -34]] },
};
export const namaBagian = (pose: string, sisi: string, n: number) => `body_pose_${pose}_${n}_${sisi}`;

/** Menekuk satu gambar lengan. Titik dalam piksel gambar itu; `sisi` +1 bila menjauhi badan berarti ke kanan layar. */
export function tekuk(g: Gambar, [bahu, siku, ujung]: [Titik, Titik, Titik], arah: Titik, sisi: 1 | -1): Gambar & { x: number; y: number } {
  const sudut = (p: Titik, q: Titik) => Math.atan2((q[0] - p[0]) * sisi, q[1] - p[1]) / RAD;   // 0 = ke bawah, + = menjauhi badan
  const a = arah[0] - sudut(bahu, siku), b = arah[1] - arah[0] - (sudut(siku, ujung) - sudut(bahu, siku));
  const putar = (p: Titik, o: Titik, d: number): Titik => { const r = -d * sisi * RAD, x = p[0] - o[0], y = p[1] - o[1]; return [o[0] + x * Math.cos(r) - y * Math.sin(r), o[1] + x * Math.sin(r) + y * Math.cos(r)]; };
  const panjang = Math.hypot(siku[0] - bahu[0], siku[1] - bahu[1]), sumbu: Titik = [(ujung[0] - bahu[0]), (ujung[1] - bahu[1])], n = Math.hypot(...sumbu), pita = panjang * 0.24;
  const bobot = (p: Titik) => { const t = Math.min(1, Math.max(0, (((p[0] - siku[0]) * sumbu[0] + (p[1] - siku[1]) * sumbu[1]) / n + pita) / (2 * pita))); return t * t * (3 - 2 * t); };
  // sudutnya yang dicampur di sekitar siku, bukan letaknya: tekukannya membulat dan tidak menipis
  const pindah = (p: Titik) => putar(putar(p, siku, b * bobot(p)), bahu, a);
  const S = 6, kol = Math.ceil(g.width / S), bar = Math.ceil(g.height / S), sudutMata: Titik[] = [], jadi: Titik[] = [];
  for (let y = 0; y <= bar; y++) for (let x = 0; x <= kol; x++) { const p: Titik = [Math.min(g.width, x * S), Math.min(g.height, y * S)]; sudutMata.push(p); jadi.push(pindah(p)); }
  const berisi = (x: number, y: number) => { for (let j = Math.max(0, y * S - 1); j < Math.min(g.height, (y + 1) * S + 1); j++) for (let i = Math.max(0, x * S - 1); i < Math.min(g.width, (x + 1) * S + 1); i++) if (g.data[(j * g.width + i) * 4 + 3]) return true; return false; };
  const kotak: { w: number; v: number[] }[] = [];
  for (let y = 0; y < bar; y++) for (let x = 0; x < kol; x++) if (berisi(x, y)) { const i = y * (kol + 1) + x; kotak.push({ w: bobot([(x + 0.5) * S, (y + 0.5) * S]), v: [i, i + 1, i + kol + 2, i + kol + 1] }); }
  kotak.sort((p, q) => p.w - q.w);   // lengan bawah di depan lengan atas
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const k of kotak) for (const i of k.v) { x0 = Math.min(x0, jadi[i][0]); x1 = Math.max(x1, jadi[i][0]); y0 = Math.min(y0, jadi[i][1]); y1 = Math.max(y1, jadi[i][1]); }
  x0 = Math.floor(x0) - 1; y0 = Math.floor(y0) - 1;
  const W = Math.ceil(x1) + 2 - x0, H = Math.ceil(y1) + 2 - y0, o = new Uint8ClampedArray(W * H * 4), warna = [0, 0, 0, 0];
  const ambil = (x: number, y: number) => {   // contoh bilinear, dibobot alfa supaya tepinya tidak menghitam
    const i = Math.floor(x - 0.5), j = Math.floor(y - 0.5), fx = x - 0.5 - i, fy = y - 0.5 - j;
    warna[0] = warna[1] = warna[2] = warna[3] = 0;
    for (let q = 0; q < 2; q++) for (let p = 0; p < 2; p++) {
      const X = i + p, Y = j + q;
      if (X < 0 || Y < 0 || X >= g.width || Y >= g.height) continue;
      const c = (Y * g.width + X) * 4, w = (p ? fx : 1 - fx) * (q ? fy : 1 - fy) * g.data[c + 3];
      warna[0] += g.data[c] * w; warna[1] += g.data[c + 1] * w; warna[2] += g.data[c + 2] * w; warna[3] += w;
    }
    if (warna[3]) { warna[0] /= warna[3]; warna[1] /= warna[3]; warna[2] /= warna[3]; }
  };
  const segitiga = (i: number, j: number, k: number) => {
    const [A, B, C] = [jadi[i], jadi[j], jadi[k]], [P, Q, R] = [sudutMata[i], sudutMata[j], sudutMata[k]], luas = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
    if (luas < 0.5) return;   // terlipat di sisi dalam siku
    const ax = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]) - x0)), bx = Math.min(W - 1, Math.ceil(Math.max(A[0], B[0], C[0]) - x0));
    const ay = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]) - y0)), by = Math.min(H - 1, Math.ceil(Math.max(A[1], B[1], C[1]) - y0));
    for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) {
      const px = x + x0 + 0.5, py = y + y0 + 0.5;
      const u = ((B[0] - px) * (C[1] - py) - (C[0] - px) * (B[1] - py)) / luas, v = ((C[0] - px) * (A[1] - py) - (A[0] - px) * (C[1] - py)) / luas, w = 1 - u - v;
      if (u < 0 || v < 0 || w <= 0) continue;
      ambil(P[0] * u + Q[0] * v + R[0] * w, P[1] * u + Q[1] * v + R[1] * w);
      const c = (y * W + x) * 4, sa = warna[3] / 255, da = (o[c + 3] / 255) * (1 - sa), t = sa + da;
      if (!sa) continue;
      for (let n = 0; n < 3; n++) o[c + n] = (warna[n] * sa + o[c + n] * da) / t;
      o[c + 3] = t * 255;
    }
  };
  for (const { v } of kotak) { segitiga(v[0], v[1], v[2]); segitiga(v[0], v[2], v[3]); }
  return { data: o, width: W, height: H, x: x0, y: y0 };
}

const lenganAsli = (q: any, sisi: string) => q.visible !== false && new RegExp(`^(body_)?arm_${sisi}$`).test(q.id);
/** Menambahkan bagian tiap pose (tersembunyi) ke rig yang punya titik lengan. */
export async function tambahPose(rig: Rig, lengan: Lengan): Promise<Rig> {
  const baru: Rig["parts"] = [], zBadan = Math.min(...rig.parts.filter((q) => q.visible !== false && /^(body_inner|jacket_torso)$/.test(q.id)).map((q) => q.zIndex));
  for (const sisi of ["R", "L"] as const) {
    const q = rig.parts.find((x) => lenganAsli(x, sisi)), t = lengan[sisi];
    if (!q || !t) continue;
    // Kotak lengan sering jauh lebih besar dari isinya; pet tampil kecil, jadi gambarnya cukup seukuran kotaknya.
    const w = Math.round(q.bounds.w), h = Math.round(q.bounds.h), { c } = await keKanvas(q.src, w, h);
    c.globalCompositeOperation = "destination-out";
    for (const d of lengan.buang || []) { c.beginPath(); for (const [x, y] of d) c.lineTo(x - q.bounds.x, y - q.bounds.y); c.fill(); }
    const g = c.getImageData(0, 0, w, h), titik = t.map(([x, y]) => [x - q.bounds.x, y - q.bounds.y]) as [Titik, Titik, Titik];
    for (const [pose, arah] of Object.entries(POSE_LENGAN)) for (const [n, a] of (arah[sisi] || []).entries()) {
      const j = tekuk(g, titik, a, sisi === "L" ? 1 : -1);
      baru.push({ ...q, id: namaBagian(pose, sisi, n), role: "fallback_body", visible: false, opacity: 1,
        ...(pose === "belakang" ? { zIndex: Math.min(q.zIndex, zBadan - 0.5) } : {}), src: keUrl(j),
        bounds: { x: j.x + q.bounds.x, y: j.y + q.bounds.y, w: j.width, h: j.height }, pivot: [...t[0]] as Titik });
    }
  }
  return baru.length ? { ...rig, parts: [...rig.parts, ...baru] } : rig;
}

/** Melebarkan kanvas supaya lengan yang terangkat tidak terpotong. */
export function lapangkan(rig: Rig): Rig {
  const pose = rig.parts.filter((q) => q.id.startsWith("body_pose_"));
  if (!pose.length) return rig;
  const x = -Math.min(0, ...pose.map((q) => q.bounds.x)), y = -Math.min(0, ...pose.map((q) => q.bounds.y)), G = (t: Titik): Titik => [t[0] + x, t[1] + y];
  const lebar = Math.max(rig.canvasWidth, ...pose.map((q) => q.bounds.x + q.bounds.w)) + x, hasil: Rig = { ...rig, canvasWidth: Math.ceil(lebar), canvasHeight: Math.ceil(rig.canvasHeight + y),
    parts: rig.parts.map((q) => ({ ...q, bounds: { ...q.bounds, x: q.bounds.x + x, y: q.bounds.y + y }, pivot: G(q.pivot), ...(q.grip ? { grip: { ...q.grip, at: G(q.grip.at) } } : {}),
      ...(typeof q.heldAtY === "number" ? { heldAtY: q.heldAtY + y } : {}) })) };
  for (const n of ["headPivot", "neckPivot", "eyeLCenter", "eyeRCenter", "mouthCenter"]) hasil[n] = G(rig[n]);
  if (rig.bust) hasil.bust = { ...rig.bust, left: G(rig.bust.left), right: G(rig.bust.right) };
  return hasil;
}
/** Nama bagian yang tampil & disembunyikan untuk satu pose. */
export function pilihPose(rig: Rig) {
  const ada = new Set(rig.parts.filter((q) => q.id.startsWith("body_pose_")).map((q) => q.id));
  return { ada, asli: { R: rig.parts.find((q) => lenganAsli(q, "R"))?.id, L: rig.parts.find((q) => lenganAsli(q, "L"))?.id } as Record<string, string | undefined> };
}
