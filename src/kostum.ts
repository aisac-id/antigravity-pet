// Lemari kostum (outfit swap): kepala dari satu paket, badan dari paket lain. Tak ada gambar baru; hanya letak, ukuran & urutan
// lapisan yang dihitung ulang. Hasilnya rig biasa: kedip, ekspresi & chibi tetap jalan.
//
// Yang dipertemukan pangkal leher, bukan dagu: panjang leher dan miring kepala di tiap gambar berbeda. Ukuran kepala diambil dari
// wajahnya, ukuran badan dari lebar bahunya; keduanya dalam satuan "wajah" (jarak mata wajah yang menghadap depan).
import type { Rig } from "./chibi";

type Bagian = Rig["parts"][number];
type Titik = [number, number];
/** Satu baris kostum.json di studio. leher = pangkal leher, bahu = lebar bahu, miring = derajat kepala mengikuti posenya; piksel paket asalnya. */
export type Kostum = { id: string; leher: Titik; bahu: number; miring?: number; rapikan?: Goresan[]; rapikanKepala?: Goresan[] };
/** Perapi bekas kepala lama (sisa dagu, lubang leher): hapus poligon, warnai yang sudah bergambar, atau isi di belakang gambarnya. */
type Goresan = { bagian: string; cara: "hapus" | "warnai" | "isi"; warna?: string; titik: Titik[] };

const BAHU = 3.15, LEHER = 0.58;   // lebar bahu & jarak dagu ke pangkal leher, dalam satuan wajah
const GULING = 0.78;               // mesin memutar kepala 0,78 derajat per satuan ParamAngleZ
const RAD = Math.PI / 180;
const putar = ([x, y]: Titik, d: number): Titik => [x * Math.cos(d * RAD) - y * Math.sin(d * RAD), x * Math.sin(d * RAD) + y * Math.cos(d * RAD)];
const wajah = (r: Rig) => r.parts.find((q) => q.id === "face_base")!;
const buang = (q: Bagian) => /^(body_gestur|prop)/.test(q.id);
const pakaian = (q: Bagian, dagu: number) => !buang(q) && q.space !== "face" &&
  (q.group === "body" || (q.group === "accessory" && q.bounds.y + q.bounds.h / 2 > dagu));

/** Goresan dikerjakan pada salinan di memori; berkas di studio tidak berubah. */
export async function rapikan(badan: Rig, goresan: Goresan[] = []): Promise<Rig> {
  const ganti = new Map<string, string>();
  for (const id of new Set(goresan.map((g) => g.bagian))) {
    const q = badan.parts.find((p) => p.id === id);
    if (!q) continue;
    const gambar = await createImageBitmap(await (await fetch(q.src)).blob());
    const kanvas = new OffscreenCanvas(gambar.width, gambar.height), c = kanvas.getContext("2d")!;
    c.drawImage(gambar, 0, 0);
    gambar.close();
    c.scale(kanvas.width / q.bounds.w, kanvas.height / q.bounds.h);
    c.translate(-q.bounds.x, -q.bounds.y);
    for (const g of goresan.filter((x) => x.bagian === id)) {
      c.globalCompositeOperation = ({ hapus: "destination-out", warnai: "source-atop", isi: "destination-over" } as const)[g.cara];
      c.fillStyle = g.warna || "#000";
      c.beginPath();
      for (const t of g.titik) c.lineTo(t[0], t[1]);
      c.fill();
    }
    ganti.set(id, URL.createObjectURL(await kanvas.convertToBlob()));
  }
  return { ...badan, parts: badan.parts.map((q) => (ganti.has(q.id) ? { ...q, src: ganti.get(q.id)! } : q)) };
}

function ukurKepala(r: Rig) {
  const b = wajah(r).bounds, l: Titik = r.eyeLCenter, k: Titik = r.eyeRCenter;
  const jarak = Math.hypot(l[0] - k[0], l[1] - k[1]), miring = Math.atan2(l[1] - k[1], l[0] - k[0]) / RAD, tegak = Math.abs(miring) < 4 ? 0 : miring;
  const mata: Titik = [(l[0] + k[0]) / 2, (l[1] + k[1]) / 2], dagu = b.y + b.h, tinggi = (dagu - mata[1]) / Math.cos(tegak * RAD);
  const arah = putar([0, tinggi], tegak);
  return { satuan: (jarak + b.w / 2.34 + tinggi / 1.25) / 3, miring: tegak, dagu, titikDagu: [mata[0] + arah[0], mata[1] + arah[1]] as Titik };
}

/** Rig gabungan. `miring` di hasilnya: tambahan ParamAngleZ supaya kepala tegak (atau miring mengikuti pose bajunya). */
export function pakaiKostum(kepala: Rig, badan: Rig, k: Kostum): Rig & { miring: number } {
  const a = ukurKepala(kepala), daguBadan = wajah(badan).bounds.y + wajah(badan).bounds.h;
  const s = (BAHU * a.satuan) / k.bahu, sudut = (k.miring || 0) - a.miring;
  // Letak dagu sesudah kepala diputar pada porosnya, lalu pangkal leher di bawahnya menurut sumbu wajah.
  const p = kepala.headPivot as Titik, d = putar([a.titikDagu[0] - p[0], a.titikDagu[1] - p[1]], sudut), ke = putar([0, LEHER * a.satuan], k.miring || 0);
  const dagu: Titik = [p[0] + d[0], p[1] + d[1]], pangkal: Titik = [dagu[0] + ke[0], dagu[1] + ke[1]];
  const X = (x: number) => pangkal[0] + (x - k.leher[0]) * s, Y = (y: number) => pangkal[1] + (y - k.leher[1]) * s;
  const T = (t: Titik): Titik => [X(t[0]), Y(t[1])];

  const zWajah = wajah(badan).zIndex, zRambut = badan.parts.find((q) => q.id === "back_hair")?.zIndex ?? -1;
  const baju = badan.parts.filter((q) => pakaian(q, daguBadan)).map((q) => ({ ...q, bounds: { x: X(q.bounds.x), y: Y(q.bounds.y), w: q.bounds.w * s, h: q.bounds.h * s },
    pivot: T(q.pivot), ...(q.grip ? { grip: { ...q.grip, at: T(q.grip.at) } } : {}), ...(typeof q.heldAtY === "number" ? { heldAtY: Y(q.heldAtY) } : {}) }));
  const zBadan = kepala.parts.find((q) => q.id === "body_inner")?.zIndex ?? wajah(kepala).zIndex;
  const sisa = kepala.parts.filter((q) => !pakaian(q, a.dagu) && !buang(q));
  // Urutan: baju di balik rambut belakang < rambut belakang < baju < wajah & rambut depan < baju di depan (mis. tangan terangkat).
  const urut = (l: Bagian[]) => [...l].sort((m, n) => m.zIndex - n.zIndex);
  const susun = [urut(baju.filter((q) => q.zIndex < zRambut)), urut(sisa.filter((q) => q.zIndex < zBadan)),
    urut(baju.filter((q) => q.zIndex >= zRambut && q.zIndex < zWajah)), urut(sisa.filter((q) => q.zIndex >= zBadan)), urut(baju.filter((q) => q.zIndex >= zWajah))].flat();
  const id = new Set<string>();
  const parts = susun.map((q, zIndex) => ({ ...q, zIndex })).filter((q) => !id.has(q.id) && id.add(q.id)).filter((q) => !q.clipBy || id.has(q.clipBy));

  // Kanvas mengikuti isinya: digeser & dilebarkan bila baju melewati tepi, dipotong bila gambar badannya memang terpotong.
  const isi = parts.filter((q) => q.visible !== false), tepi = 8;
  const kiri = Math.min(0, ...isi.map((q) => q.bounds.x - tepi)), atas = Math.min(0, ...isi.map((q) => q.bounds.y - tepi));
  const kanan = Math.max(...isi.map((q) => q.bounds.x + q.bounds.w + tepi)), bawahBaju = Math.max(...baju.filter((q) => q.visible !== false).map((q) => q.bounds.y + q.bounds.h));
  const terpotong = bawahBaju >= Y(badan.canvasHeight) - 3 * s;
  const G = (t: Titik): Titik => [t[0] - kiri, t[1] - atas];
  const bust = badan.bust && { ...badan.bust, left: G(T(badan.bust.left)), right: G(T(badan.bust.right)), radius: [badan.bust.radius[0] * s, badan.bust.radius[1] * s] };
  const hasil: Rig & { miring: number } = { ...kepala, parts: parts.map((q) => ({ ...q, bounds: { ...q.bounds, x: q.bounds.x - kiri, y: q.bounds.y - atas }, pivot: G(q.pivot),
      ...(q.grip ? { grip: { ...q.grip, at: G(q.grip.at) } } : {}), ...(typeof q.heldAtY === "number" ? { heldAtY: q.heldAtY - atas } : {}) })),
    canvasWidth: Math.ceil(kanan - kiri), canvasHeight: Math.ceil((terpotong ? Y(badan.canvasHeight) : bawahBaju + tepi) - atas), bust, miring: sudut / GULING };
  for (const n of ["headPivot", "eyeLCenter", "eyeRCenter", "mouthCenter"]) hasil[n] = G(kepala[n]);
  hasil.neckPivot = G([dagu[0] - ke[0] * 0.36, dagu[1] - ke[1] * 0.36]);   // sedikit di atas dagu, seperti di rig studio
  delete hasil.glue;
  return hasil;
}
