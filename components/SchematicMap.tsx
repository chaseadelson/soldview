"use client";

/**
 * SchematicMap — the stylised map from the owner's mockups: soft
 * sage street blocks and white roads drawn as pure SVG. NO map
 * tiles, NO provider, NO API key — it is a schematic, and every
 * surface that renders it says so in a caption.
 *
 * Pins are projected from real lat/lng (lib/geocode.ts results) with
 * a simple equirectangular projection — good enough to show the
 * shape of a day's route or where an agent's signs sit, never
 * presented as to-scale geography.
 */

import type { GeoPoint } from "@/lib/geocode";

export interface ProjectedPin {
  /** Percentage positions inside the map box (0–100). */
  left: number;
  top: number;
  /** Numbered route pin (1, 2, 3…) — or a sign pin when omitted. */
  label?: string;
  selected?: boolean;
  onClick?: () => void;
}

/**
 * Project lat/lng points into percentage positions. Longitude is
 * scaled by cos(mean latitude) (equirectangular). Points are padded
 * into the middle 76% of the box; a single point (or zero span) sits
 * at the centre.
 */
export function projectPoints(points: GeoPoint[]): { left: number; top: number }[] {
  if (points.length === 0) return [];
  const meanLat =
    points.reduce((s, p) => s + p.lat, 0) / points.length;
  const kx = Math.cos((meanLat * Math.PI) / 180) || 1;
  const xs = points.map((p) => p.lon * kx);
  const ys = points.map((p) => p.lat);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const PAD = 12; // percent kept clear on each side
  const usable = 100 - PAD * 2;
  return points.map((_, i) => ({
    left: spanX < 1e-9 ? 50 : PAD + ((xs[i] - minX) / spanX) * usable,
    top: spanY < 1e-9 ? 50 : PAD + ((maxY - ys[i]) / spanY) * usable,
  }));
}

/* Deterministic block pattern (fixed seed — server and client render
   the same streets, no hydration surprises). */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BLOCKS = (() => {
  const rand = mulberry32(20261212);
  const blocks: { x: number; y: number; w: number; h: number; tone: number }[] = [];
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 8; col++) {
      blocks.push({
        x: col * 62 + 6 + rand() * 6,
        y: row * 52 + 6 + rand() * 6,
        w: 44 + rand() * 8,
        h: 34 + rand() * 8,
        tone: Math.floor(rand() * 3),
      });
    }
  }
  return blocks;
})();

const BLOCK_TONES = ["#E7EDDB", "#DFE8CF", "#EDF1E2"];

export default function SchematicMap({
  pins,
  route = false,
  className = "",
  decorativePin = false,
}: {
  pins: ProjectedPin[];
  /** Draw the route polyline through the pins, in order. */
  route?: boolean;
  className?: string;
  /** Render one centred sign pin with no data behind it (used by the
   *  agent home's active-order card when the address can't be
   *  geocoded — the card is illustrative, the job data is real). */
  decorativePin?: boolean;
}) {
  const shownPins = decorativePin
    ? [{ left: 50, top: 46 }]
    : pins;
  const line = route
    ? shownPins.map((p) => `${p.left * 5},${p.top * 3.2}`).join(" ")
    : null;

  return (
    <div
      className={`relative overflow-hidden rounded-[20px] bg-[#EDF1E2] ring-1 ring-line ${className}`}
    >
      <svg
        viewBox="0 0 500 320"
        className="block h-full w-full"
        preserveAspectRatio="none"
        aria-hidden
      >
        {/* street blocks */}
        {BLOCKS.map((b, i) => (
          <rect
            key={i}
            x={b.x}
            y={b.y}
            width={b.w}
            height={b.h}
            rx={5}
            fill={BLOCK_TONES[b.tone]}
          />
        ))}
        {/* a park + a lake, like the mocks */}
        <rect x={392} y={196} width={96} height={66} rx={10} fill="#CFE0BC" />
        <path
          d="M428 6c34 4 62 22 66 48 3 22-14 36-36 38-24 2-48-10-52-32C403 38 410 3 428 6Z"
          fill="#C3D9E4"
        />
        {/* roads */}
        <g stroke="#FFFFFF" strokeWidth="7" fill="none" strokeLinecap="round" opacity="0.9">
          <path d="M-10 84 C 120 70, 300 108, 510 76" />
          <path d="M-10 208 C 140 226, 320 188, 510 224" />
          <path d="M96 -10 C 84 110, 118 220, 96 330" />
          <path d="M268 -10 C 282 96, 246 214, 272 330" />
          <path d="M420 -10 C 406 90, 436 210, 418 330" />
        </g>
        {/* route polyline (viewBox coords) */}
        {line && (
          <polyline
            points={line}
            fill="none"
            stroke="#1D4634"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.85"
          />
        )}
      </svg>

      {/* pins */}
      {shownPins.map((pin, i) => (
        <button
          key={i}
          type="button"
          onClick={pin.onClick}
          disabled={!pin.onClick}
          aria-label={
            pin.label ? `Stop ${pin.label}` : `Sign ${i + 1}`
          }
          className={`absolute -translate-x-1/2 -translate-y-full ${
            pin.onClick ? "cursor-pointer" : "cursor-default"
          }`}
          style={{ left: `${pin.left}%`, top: `${pin.top}%` }}
        >
          <svg
            viewBox="0 0 40 48"
            className={`drop-shadow-md ${
              pin.selected ? "h-12 w-10" : "h-10 w-8"
            }`}
            aria-hidden
          >
            <path
              d="M20 47C18.6 40.5 4 30.6 4 19.5 4 10.4 11.2 3 20 3s16 7.4 16 16.5C36 30.6 21.4 40.5 20 47Z"
              fill={pin.selected ? "#5B7F5E" : "#1D4634"}
              stroke="#FFFFFF"
              strokeWidth="2.5"
            />
            {pin.label ? (
              <text
                x="20"
                y="26"
                textAnchor="middle"
                fontSize="16"
                fontWeight="700"
                fill="#FFFFFF"
                fontFamily="Inter, sans-serif"
              >
                {pin.label}
              </text>
            ) : (
              <g stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round">
                {/* mini sign-post glyph */}
                <line x1="15" y1="11" x2="15" y2="29" />
                <line x1="15" y1="13" x2="27" y2="13" />
                <rect x="19" y="16" width="9" height="7" fill="#FFFFFF" stroke="none" />
              </g>
            )}
          </svg>
        </button>
      ))}
    </div>
  );
}
