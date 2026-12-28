// Bundel src/pet.ts + mesin gambar dari studio → app/pet2d.js (tidak masuk repo: mesinnya AGPL-3.0 milik studio).
import { build } from "esbuild";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cariStudio, kurangStudio } from "./studio.mjs";

const studio = cariStudio();
const kurang = studio ? kurangStudio(studio) : "Folder studio LangCore tidak ditemukan. Taruh di sebelah folder ini dengan nama langcore-live2d-studio, atau atur TEMAN_STUDIO.";
if (kurang) { console.error(kurang); process.exit(1); }
await build({
  absWorkingDir: path.join(path.dirname(fileURLToPath(import.meta.url)), ".."),
  entryPoints: ["src/pet.ts"], outfile: "app/pet2d.js", bundle: true, format: "esm", platform: "browser", target: "chrome130",
  alias: { "banana-live2d-player": path.join(studio, "node_modules/banana-live2d-player/dist/index.js"), "@studio": path.join(studio, "src") },
  legalComments: "eof", logLevel: "warning",
  banner: { js: "// Dibangun oleh alat/bangun.mjs, jangan disunting. Mesin gambar: banana-live2d-player + tambalan langcore-live2d-studio (AGPL-3.0)." },
});
console.log(`Siap. Studio: ${studio}`);
