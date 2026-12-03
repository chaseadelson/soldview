// Icon generation: draws the Soldview signpost mark (navy field,
// cream post, accent boards — the brand lockup from components/Header)
// as an inline SVG and rasterises it with sharp (bundled with Next).
// Runs as part of `npm run build` (the PNGs are git-ignored build outputs —
// the GitHub snapshot push is UTF-8 only, so binaries can't be committed).
// Failure is non-fatal: without sharp the build continues and the manifest
// icons simply 404 until a build with sharp available regenerates them.
import { mkdirSync } from "node:fs";

let sharp;
try {
  sharp = (await import("sharp")).default;
} catch {
  console.warn("generate-icons: sharp unavailable — skipping icon generation");
  process.exit(0);
}

const NAVY = "#192633";
const ACCENT = "#DA693D";
const CREAM = "#F5F4F0";

function svg(pad = 0) {
  const inner = 512 - pad * 2;
  const s = inner / 512;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${NAVY}"/>
  <g transform="translate(${pad} ${pad}) scale(${s})">
    <rect x="246" y="120" width="20" height="290" rx="6" fill="${CREAM}"/>
    <polygon points="256,138 402,138 436,166 402,194 256,194" fill="${ACCENT}"/>
    <polygon points="256,222 110,222 76,250 110,278 256,278" fill="${ACCENT}"/>
    <rect x="206" y="404" width="100" height="16" rx="6" fill="${CREAM}"/>
  </g>
</svg>`;
}

mkdirSync("public/icons", { recursive: true });
const jobs = [
  { file: "public/icons/icon-192.png", size: 192, pad: 0 },
  { file: "public/icons/icon-512.png", size: 512, pad: 0 },
  // Maskable: keep the mark inside the ~80% safe zone.
  { file: "public/icons/icon-maskable-512.png", size: 512, pad: 52 },
  // Apple touch icons must be fully opaque — the navy field covers it.
  { file: "public/icons/apple-touch-icon.png", size: 180, pad: 0 },
];
for (const j of jobs) {
  try {
    await sharp(Buffer.from(svg(j.pad)))
      .resize(j.size, j.size)
      .png()
      .toFile(j.file);
    console.log("wrote", j.file);
  } catch (err) {
    console.warn("generate-icons: failed for", j.file, "-", err.message);
  }
}
