// Icon generation: draws the Soldview sign-post mark (deep-green
// field, cream post, cream hanging panel with a green roof glyph —
// the v3.0 brand lockup from components/Logo) as an inline SVG and
// rasterises it with sharp (bundled with Next).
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

const FOREST = "#1D4634";
const FOREST_DEEP = "#17402E";
const CREAM = "#FAF7F0";

function svg(pad = 0) {
  const inner = 512 - pad * 2;
  const s = inner / 512;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${FOREST}"/>
  <g transform="translate(${pad} ${pad}) scale(${s})">
    <rect x="148" y="96" width="26" height="330" rx="10" fill="${CREAM}"/>
    <rect x="148" y="96" width="252" height="26" rx="10" fill="${CREAM}"/>
    <rect x="238" y="122" width="9" height="26" fill="${CREAM}"/>
    <rect x="341" y="122" width="9" height="26" fill="${CREAM}"/>
    <rect x="196" y="148" width="196" height="150" rx="12" fill="${CREAM}"/>
    <polygon points="294,182 340,222 322,222 294,197 266,222 248,222" fill="${FOREST_DEEP}"/>
    <rect x="126" y="418" width="70" height="14" rx="7" fill="${CREAM}" opacity="0.85"/>
  </g>
</svg>`;
}

mkdirSync("public/icons", { recursive: true });
const jobs = [
  { file: "public/icons/icon-192.png", size: 192, pad: 0 },
  { file: "public/icons/icon-512.png", size: 512, pad: 0 },
  // Maskable: keep the mark inside the ~80% safe zone.
  { file: "public/icons/icon-maskable-512.png", size: 512, pad: 52 },
  // Apple touch icons must be fully opaque — the green field covers it.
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
