// Properti: gambar vektor kecil di sekitar pet, satu set per keadaan. Digambar sendiri (SVG), tanpa berkas gambar.
// Satuan: 100 = tinggi kepala (ubun-dagu); titik (0,0) = dagu. `depan` di atas badan, `belakang` di balik tokoh.
type Set = { depan?: string; belakang?: string };
const bulat = (n: number) => Math.round(n * 10) / 10;
const ulang = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join("");
const acak = (i: number) => { const x = Math.sin(i * 127.1) * 43758.5; return x - Math.floor(x); };   // tetap sama tiap kali

const bintang = (x: number, y: number, r: number, kelas = "", jeda = 0) => `<g transform="translate(${x} ${y})"><path class="${kelas}" style="animation-delay:${jeda}s"
  d="M0 ${-r}Q${bulat(r * .18)} ${bulat(-r * .18)} ${r} 0Q${bulat(r * .18)} ${bulat(r * .18)} 0 ${r}Q${bulat(-r * .18)} ${bulat(r * .18)} ${-r} 0Q${bulat(-r * .18)} ${bulat(-r * .18)} 0 ${-r}Z"/></g>`;
const hati = (x: number, y: number, s: number, jeda = 0) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path class="naik" style="animation-delay:${jeda}s" fill="#ff6f91" stroke="#fff" stroke-width="1.6" d="M0 8C-14-2-9-13-1-8Q0-7 0-6Q0-7 1-8C9-13 14-2 0 8Z"/></g>`;
const kaca = `fill="var(--kaca)" stroke="var(--agen)" stroke-width="1.6"`;

/** Layar hologram berisi baris yang mengetik sendiri. */
const layar = (x: number, y: number, w: number, h: number, isi: string, judul = true) => `<g transform="translate(${x} ${y})"><g class="ambang">
  <rect width="${w}" height="${h}" rx="6" ${kaca}/>${judul ? `<path d="M0 6a6 6 0 0 1 6-6h${w - 12}a6 6 0 0 1 6 6v5H0Z" fill="var(--agen)"/>
  <circle cx="7" cy="5.6" r="1.7" fill="#fff"/><circle cx="12.5" cy="5.6" r="1.7" fill="#fff" opacity=".7"/><circle cx="18" cy="5.6" r="1.7" fill="#fff" opacity=".45"/>` : ""}${isi}</g></g>`;
const WARNA_KODE = ["#8fd3ff", "#ffd479", "#ff9ec4", "#a5efb4"];
const barisKode = (x: number, y: number, n: number, lebar: number) => ulang(n, (i) => {
  const masuk = [0, 6, 12, 12, 6, 0][i % 6], w = 10 + acak(i + 3) * 14, w2 = 8 + acak(i + 9) * (lebar - masuk - w - 14);
  return `<g class="ketik" style="animation-delay:${bulat(i * .55)}s"><rect x="${x + masuk}" y="${y + i * 6.2}" width="${bulat(w)}" height="2.8" rx="1.4" fill="${WARNA_KODE[i % 4]}"/>
    <rect x="${bulat(x + masuk + w + 3)}" y="${y + i * 6.2}" width="${bulat(Math.max(5, w2))}" height="2.8" rx="1.4" fill="#e9ecff" opacity=".75"/></g>`;
});

export const PROPERTI: Record<string, Set> = {
  pikir: { depan: `<g transform="translate(8 36)"><g fill="#fff" stroke="var(--agen)" stroke-width="1.6"><circle class="muncul" cx="46" cy="-80" r="3.4"/><circle class="muncul" style="animation-delay:.18s" cx="55" cy="-90" r="5"/>
    <g class="ambang"><path d="M66-104a11 11 0 0 1 4-21a14 14 0 0 1 26-5a12 12 0 0 1 14 13a9.5 9.5 0 0 1-4 18q-20 3-40-5Z"/></g></g>
    ${ulang(3, (i) => `<circle class="titik" style="animation-delay:${bulat(i * .2)}s" cx="${79 + i * 9}" cy="-111" r="2.9" fill="var(--agen)"/>`)}</g>` },
  tulis: { depan: `${layar(-45, 14, 90, 47, barisKode(7, 16.5, 5, 74))}
    <g class="ambang"><path d="M-52 65h104l7 9q1 2-2 2H-57q-3 0-2-2Z" fill="var(--agen)" stroke="#fff" stroke-width="1.4"/>
    ${ulang(9, (i) => `<rect class="tuts" style="animation-delay:${bulat(acak(i) * .9)}s" x="${-43 + i * 9.8}" y="67.5" width="7.4" height="3.2" rx="1.2" fill="#fff"/>`)}</g>` },
  baca: { depan: `<g transform="translate(0 52)"><g class="ambang"><path d="M0-14Q-22-25-44-17V17Q-22 9 0 20Q22 9 44 17V-17Q22-25 0-14Z" fill="#fffdf6" stroke="var(--agen)" stroke-width="2" stroke-linejoin="round"/>
    <path d="M0-14V20" stroke="var(--agen)" stroke-width="1.6"/>${ulang(4, (i) => `<path d="M-38 ${-10 + i * 6}q16-5 32 3M6 ${-7 + i * 6}q16-8 32-3" stroke="#b9b4cf" stroke-width="1.5" fill="none"/>`)}
    <path class="lembar" d="M0-14Q22-25 44-17V17Q22 9 0 20Z" fill="#fff" stroke="var(--agen)" stroke-width="1.4"/></g></g>` },
  cari: { depan: `<g id="kacaPembesar"><circle r="17" fill="#d9f2ff" fill-opacity=".16" stroke="var(--agen)" stroke-width="4.5"/><path d="M-9-7Q-5-13 3-12" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/>
    <path d="M12.5 12.500L29 29" stroke="var(--agen)" stroke-width="8" stroke-linecap="round"/><path d="M17 17L29 29" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".6"/></g>` },
  terminal: { depan: layar(28, 6, 80, 54, `<g font-family="ui-monospace,Consolas,monospace" font-size="7.5" fill="#a5efb4"><text x="7" y="22">&gt; jalan</text><rect class="kedip" x="41" y="16.5" width="4" height="6.5" fill="#a5efb4"/></g>
    ${ulang(2, (i) => `<rect class="ketik" style="animation-delay:${.4 + i * .5}s" x="7" y="${27 + i * 5.5}" width="${46 - i * 14}" height="2.6" rx="1.3" fill="#e9ecff" opacity=".65"/>`)}
    <rect x="7" y="42" width="66" height="6" rx="3" fill="#fff" opacity=".22"/><rect class="maju" x="7" y="42" width="66" height="6" rx="3" fill="var(--agen)"/>`) },
  jelajah: { depan: `<g transform="translate(70 18)"><g class="ambang"><circle r="24" fill="#bfe6ff" stroke="var(--agen)" stroke-width="2.2"/>
    <g fill="none" stroke="var(--agen)" stroke-width="1.5"><path d="M-24 0H24M-20-12.500Q0-7 20-12.500M-20 12.500Q0 7 20 12.5"/><ellipse class="putarBola" rx="22" ry="24"/><ellipse class="putarBola" style="animation-delay:-1.100s" rx="22" ry="24"/></g>
    <path d="M7 5l17 7-7 2.500L13 22Z" fill="#fff" stroke="#33304a" stroke-width="1.6" stroke-linejoin="round"/></g></g>` },
  tim: { depan: ulang(3, (i) => `<g transform="translate(${[-74, 74, 58][i]} ${[2, -26, 40][i]})"><g class="ambang" style="animation-delay:${-i * .7}s"><path d="M0-15v-6" stroke="#33304a" stroke-width="1.6"/><circle class="kedip" cy="-22" r="2.6" fill="var(--agen)"/>
    <rect x="-13" y="-15" width="26" height="20" rx="8" fill="#fff" stroke="#33304a" stroke-width="1.8"/><rect x="-9" y="-11" width="18" height="11" rx="5" fill="#33304a"/><circle cx="-4" cy="-5.5" r="1.9" fill="#8fd3ff"/><circle cx="4" cy="-5.5" r="1.9" fill="#8fd3ff"/>
    <path d="M-8 7h16l-2 9H-6Z" fill="var(--agen)" stroke="#33304a" stroke-width="1.6" stroke-linejoin="round"/></g></g>`) },
  tunggu: { depan: `<g transform="translate(66 -62)"><g class="ketuk"><path d="M-19-24h38a7 7 0 0 1 7 7v26a7 7 0 0 1-7 7H-4l-14 12 3-12h-4a7 7 0 0 1-7-7v-26a7 7 0 0 1 7-7Z" fill="#ffd23f" stroke="#33304a" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M0-17V-3" stroke="#33304a" stroke-width="5.5" stroke-linecap="round"/><circle cy="7" r="3.2" fill="#33304a"/></g></g>` },
  rapikan: { depan: `${ulang(4, (i) => `<g class="masukKotak" style="animation-delay:${i * .5}s"><rect x="${-9 + (i % 2) * 5}" y="14" width="14" height="17" rx="2" fill="#fff" stroke="#33304a" stroke-width="1.5"/><path d="M${-6 + (i % 2) * 5} 20h8m-8 4h6" stroke="#b9b4cf" stroke-width="1.5"/></g>`)}
    <path d="M-27 52h54l-4 26h-46Z" fill="#e2b07a" stroke="#33304a" stroke-width="2" stroke-linejoin="round"/><path d="M-31 46h62v8h-62Z" fill="#f0c896" stroke="#33304a" stroke-width="2" stroke-linejoin="round"/><path d="M-5 58h10v7H-5Z" fill="#fff" opacity=".8"/>` },
  galat: { depan: `<g transform="translate(64 -50)"><g class="getar"><path d="M0-22L23 18a4 4 0 0 1-3 6h-40a4 4 0 0 1-3-6Z" fill="#ff5d6c" stroke="#33304a" stroke-width="2.4" stroke-linejoin="round"/><path d="M-6 3l12 12m0-12L-6 15" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/></g></g>
    <g class="kedip" stroke="#ff5d6c" stroke-width="3" stroke-linecap="round"><path d="M-58-74l-12-9M-66-58h-14M-52-88l-6-13"/></g>` },
  selesai: { belakang: ulang(18, (i) => `<rect class="kertas" style="--dx:${bulat((acak(i) - .5) * 230)}px;--r:${Math.round(acak(i + 7) * 720)}deg;animation-delay:${bulat(acak(i + 2) * .5)}s" x="-3" y="-60" width="${5 + (i % 3)}" height="8" rx="1.4" fill="${["#ffd23f", "#ff6f91", "#6fd3ff", "#8ee59b", "#b69cff"][i % 5]}"/>`),
    depan: `<g transform="translate(62 -56)"><g class="ketuk"><circle r="17" fill="#35c878" stroke="#fff" stroke-width="3"/><path d="M-8 0l6 6.500L9-6" stroke="#fff" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g></g>` },
  lelah: { depan: `<g transform="translate(64 -40)"><g class="ambang"><rect x="-20" y="-11" width="38" height="22" rx="5" fill="#fff" stroke="#33304a" stroke-width="2.4"/><rect x="19" y="-5" width="5" height="10" rx="2" fill="#33304a"/><rect class="kedip" x="-16" y="-7" width="7" height="14" rx="2" fill="#ff5d6c"/></g></g>` },
  sapa: { belakang: `<g fill="#ffd23f">${bintang(-66, -70, 9, "kelip")}${bintang(70, -84, 12, "kelip", .4)}${bintang(78, -36, 7, "kelip", .8)}</g>` },
  ngopi: { depan: `<g transform="translate(40 44)"><g class="ambang"><path d="M-15-10h27v17a8 8 0 0 1-8 8h-11a8 8 0 0 1-8-8Z" fill="#fff" stroke="#33304a" stroke-width="2.2"/><path d="M12-5h5a5 5 0 0 1 0 11h-5" fill="none" stroke="#33304a" stroke-width="2.2"/><path d="M-13-8h23v3h-23Z" fill="#8a5a3c"/>
    <g fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"><path class="uap" d="M-8-15q-4-5 0-9t0-9"/><path class="uap" style="animation-delay:.7s" d="M3-15q-4-5 0-9t0-9"/></g></g></g>` },
  musik: { depan: `<g fill="var(--agen)" stroke="#fff" stroke-width="1.6" paint-order="stroke">${ulang(3, (i) => `<g transform="translate(${[-68, 64, 80][i]} ${[-52, -70, -26][i]})"><path class="nada" style="animation-delay:${i * .6}s" d="M-2 9a6 4.8 0 1 1-3-4V-13L10-17V4a6 4.8 0 1 1-3-4V-8L-2-5.500Z"/></g>`)}</g>` },
  tidur: { depan: `<g font-family="system-ui" font-weight="800" fill="#fff" stroke="var(--agen)" stroke-width="3" paint-order="stroke">${ulang(3, (i) => `<text class="nada" style="animation-delay:${i * .8}s" x="${46 + i * 13}" y="${-66 - i * 15}" font-size="${14 + i * 5}">Z</text>`)}</g>` },
  elus: { depan: hati(-58, -60, 1, 0) + hati(60, -74, 1.2, .3) + hati(72, -34, .8, .6) + hati(-70, -24, .8, .9) },
  tegur: { depan: `<g transform="translate(52 -92)"><g class="ketuk"><path d="M-9-3q6 0 6-7M9-3q-6 0-6-7M-9 4q6 0 6 7M9 4q-6 0-6 7" stroke="#ff5d6c" stroke-width="4" fill="none" stroke-linecap="round"/></g></g>` },
};
PROPERTI.bangga = { belakang: PROPERTI.selesai.belakang, depan: `<g transform="translate(60 -58)"><g class="ketuk"><path d="M-13-17h26v9q0 15-13 17q-13-2-13-17Z" fill="#ffd23f" stroke="#33304a" stroke-width="2.2" stroke-linejoin="round"/><path d="M-13-13h-7q0 13 9 14M13-13h7q0 13-9 14M0 9v7m-9 2h18" stroke="#33304a" stroke-width="2.2" fill="none" stroke-linecap="round"/><g fill="#fff">${bintang(0, -5, 6)}</g></g></g>` };
PROPERTI.mogok = PROPERTI.galat;
PROPERTI.marah = PROPERTI.tegur;
