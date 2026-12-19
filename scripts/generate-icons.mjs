// Icon generation: draws the Soldview app icon (deep forest green
// tile, cream sign — post, top bar, hangers, plain panel; the artwork
// from assets/app-icon/soldview-icon.svg, also inlined in
// components/auth/AppIcon and components/Logo) as an inline SVG and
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
const CREAM = "#FAF7F0";

// The cream sign, in the master artwork's 120×120 space.
const SIGN = `
    <rect x="27" y="22" width="11" height="78" rx="5.5" fill="${CREAM}"/>
    <rect x="27" y="22" width="67" height="11" rx="5.5" fill="${CREAM}"/>
    <rect x="52" y="33" width="6" height="9" fill="${CREAM}"/>
    <rect x="80" y="33" width="6" height="9" fill="${CREAM}"/>
    <rect x="44" y="42" width="48" height="34" rx="7" fill="${CREAM}"/>`;

// "tile": the rounded app-icon tile on transparency (the shipped
// icon-192/512). "full": green field edge to edge, for the Apple
// touch icon, which must be fully opaque. "maskable": green field
// with the sign shrunk into the safe zone (viewBox expanded by
// 17.6 units a side, matching the shipped icon-512-maskable).
function svg(variant) {
  if (variant === "tile") {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 120 120">
  <rect width="120" height="120" rx="27" fill="${FOREST}"/>${SIGN}
</svg>`;
  }
  if (variant === "maskable") {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="-17.6 -17.6 155.2 155.2">
  <rect x="-17.6" y="-17.6" width="155.2" height="155.2" fill="${FOREST}"/>${SIGN}
</svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 120 120">
  <rect width="120" height="120" fill="${FOREST}"/>${SIGN}
</svg>`;
}

mkdirSync("public/icons", { recursive: true });
const jobs = [
  { file: "public/icons/icon-192.png", size: 192, variant: "tile" },
  { file: "public/icons/icon-512.png", size: 512, variant: "tile" },
  { file: "public/icons/icon-maskable-512.png", size: 512, variant: "maskable" },
  // Apple touch icons must be fully opaque — the green field covers it.
  { file: "public/icons/apple-touch-icon.png", size: 180, variant: "full" },
];
for (const j of jobs) {
  try {
    await sharp(Buffer.from(svg(j.variant)))
      .resize(j.size, j.size)
      .png()
      .toFile(j.file);
    console.log("wrote", j.file);
  } catch (err) {
    console.warn("generate-icons: failed for", j.file, "-", err.message);
  }
}
