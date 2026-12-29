// Baca & simpan gambar bagian rig di memori.

/** Gambar dari src sebagai kanvas; w × h bila ukurannya perlu diubah. */
export async function keKanvas(src: string, w?: number, h?: number) {
  const g = await createImageBitmap(await (await fetch(src)).blob()), k = new OffscreenCanvas(w || g.width, h || g.height), c = k.getContext("2d", { willReadFrequently: true })!;
  c.imageSmoothingQuality = "high"; c.drawImage(g, 0, 0, k.width, k.height); g.close();
  return { k, c };
}

/** Isi berkas BMP 32-bit (RGBA apa adanya, baris teratas dulu). */
export function bmp({ data, width, height }: { data: Uint8ClampedArray; width: number; height: number }) {
  const kepala = new DataView(new ArrayBuffer(122)), u32 = (o: number, v: number) => kepala.setUint32(o, v >>> 0, true);
  kepala.setUint16(0, 0x4d42, true); u32(2, 122 + data.length); u32(10, 122);
  u32(14, 108); u32(18, width); u32(22, -height); kepala.setUint16(26, 1, true); kepala.setUint16(28, 32, true); u32(30, 3); u32(34, data.length);   // BITMAPV4HEADER, BI_BITFIELDS
  u32(54, 0xff); u32(58, 0xff00); u32(62, 0xff0000); u32(66, 0xff000000); u32(70, 0x73524742);   // topeng R, G, B, A; sRGB
  return [kepala.buffer as ArrayBuffer, data] as [ArrayBuffer, Uint8ClampedArray];
}
/** Alamat blob: untuk gambar itu. Bukan PNG: convertToBlob menunggu halaman menganggur, dan selama tokoh lama masih bergerak bisa berdetik-detik. */
export const keUrl = (g: { data: Uint8ClampedArray; width: number; height: number }) => URL.createObjectURL(new Blob(bmp(g) as BlobPart[], { type: "image/bmp" }));
