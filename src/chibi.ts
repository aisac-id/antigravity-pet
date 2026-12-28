// Chibi: rig studio berlapis, jadi badannya bisa dikecilkan terhadap leher sementara kepalanya tetap. Tak ada gambar baru;
// hanya kotak (bounds) dan poros tiap bagian yang dipindah sebelum rig dimuat, jadi rambut, kedip & ekspresi tetap hidup.
type Kotak = { x: number; y: number; w: number; h: number };
type Bagian = { id: string; group?: string; bounds: Kotak; pivot: [number, number]; space?: string; [k: string]: any };
export type Rig = { parts: Bagian[]; canvasWidth: number; canvasHeight: number; neckPivot: [number, number]; [k: string]: any };

const BADAN = 1.75;     // tinggi badan (dagu-kaki) dalam tinggi kepala; tokoh asli 5-6 kepala
const RAMBUT = 0.9;     // rambut panjang berhenti di sini (bagian dari tinggi badan), kalau tidak menyapu lantai

const kotak = (rig: Rig, id: string) => rig.parts.find((q) => q.id === id)?.bounds;

const LENGAN = /arm|hand|sleeve/;
/** Bisa dibuat chibi? Tidak bila rebah (faceFrame) atau tangannya menyentuh wajah: tangan ikut badan, jadi akan terlepas dari
 *  wajahnya. Kotak lengan sering jauh lebih besar dari gambarnya, jadi yang dihitung pikselnya. */
export async function bisaChibi(rig: Rig, mentah: any) {
  if (Array.isArray(mentah.faceFrame)) return false;
  const w = kotak(rig, "face_base");
  if (!w) return false;
  const [x0, y0, x1, y1] = [w.x, w.y + w.h * 0.1, w.x + w.w, w.y + w.h * 0.85];
  for (const q of rig.parts) {
    const b = q.bounds;
    if (!LENGAN.test(q.id) || q.group === "face" || q.visible === false || /^(body_gestur|prop)/.test(q.id)) continue;
    const kx = Math.max(x0, b.x), ky = Math.max(y0, b.y), lx = Math.min(x1, b.x + b.w) - kx, ly = Math.min(y1, b.y + b.h) - ky;
    if (lx < 4 || ly < 4) continue;
    const gambar = await createImageBitmap(await (await fetch(q.src)).blob());
    const c = new OffscreenCanvas(40, 40).getContext("2d", { willReadFrequently: true })!;
    const sx = gambar.width / b.w, sy = gambar.height / b.h;
    c.drawImage(gambar, (kx - b.x) * sx, (ky - b.y) * sy, lx * sx, ly * sy, 0, 0, 40, 40);
    gambar.close();
    const d = c.getImageData(0, 0, 40, 40).data;
    let isi = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 60) isi++;
    if ((isi / 1600) * lx * ly > w.w * w.h * 0.03) return false;
  }
  return true;
}

/** Bagian yang ikut kepala: wajah, rambut, telinga, hiasan yang tergantung di atas dagu. */
function diKepala(q: Bagian, dagu: number) {
  if (q.group === "face" || q.group === "head" || q.space === "face") return true;
  if (q.group === "hair") return true;
  if (q.group === "body") return false;
  return q.bounds.y + Math.min(q.bounds.h * 0.5, 60) < dagu && q.pivot[1] < dagu + 4;
}

export function buatChibi(rig: Rig): Rig {
  const wajah = kotak(rig, "face_base")!, dagu = wajah.y + wajah.h;
  const nx = rig.neckPivot[0], ny = Math.min(rig.neckPivot[1], dagu);
  const badan = rig.parts.filter((q) => q.visible !== false && !/^(body_gestur|prop)/.test(q.id) && !diKepala(q, dagu));
  const bawah = Math.min(rig.canvasHeight, Math.max(...badan.map((q) => q.bounds.y + q.bounds.h)));
  const ubun = kotak(rig, "hair_bangs")?.y ?? wajah.y, kepala = dagu - Math.min(ubun, wajah.y);
  // Gambar yang terpotong di paha (dasarnya di tepi kanvas, tingginya kurang) sudah pendek: cukup separuh.
  const potong = bawah >= rig.canvasHeight - 3 && bawah - ny < kepala * 4.5;
  const s = potong ? 0.5 : Math.min(0.56, Math.max(0.3, (BADAN * kepala) / (bawah - ny)));
  const lantai = ny + (bawah - ny) * s, ujung = ny + (lantai - ny) * RAMBUT;
  const X = (x: number) => nx + (x - nx) * s, Y = (y: number) => ny + (y - ny) * s;
  const parts = rig.parts.map((q) => {
    const b = q.bounds;
    if (!diKepala(q, dagu)) {
      return { ...q, bounds: { x: X(b.x), y: Y(b.y), w: b.w * s, h: b.h * s }, pivot: [X(q.pivot[0]), Y(q.pivot[1])] as [number, number],
        ...(q.grip ? { grip: { ...q.grip, at: [X(q.grip.at[0]), Y(q.grip.at[1])] } } : {}) };
    }
    if (q.group === "hair" && b.y + b.h > dagu + wajah.h * 0.3) {   // rambut panjang: dipendekkan & sedikit dirampingkan
      const sasaran = Math.min(b.h * 0.8, Math.max(b.h * 0.45, ujung - b.y)), k = sasaran / b.h, kx = 0.55 + 0.45 * k;
      const px = q.pivot[0];
      return { ...q, bounds: { x: px + (b.x - px) * kx, y: b.y, w: b.w * kx, h: sasaran } };
    }
    return q;
  });
  const bust = rig.bust && { ...rig.bust, left: [X(rig.bust.left[0]), Y(rig.bust.left[1])], right: [X(rig.bust.right[0]), Y(rig.bust.right[1])],
    radius: [rig.bust.radius[0] * s, rig.bust.radius[1] * s] };
  return { ...rig, parts, ...(bust ? { bust } : {}) };
}
