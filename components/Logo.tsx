import { platformConfig } from "@/lib/config";

/**
 * The Soldview brand lockup: the app-icon mark — a deep forest
 * green tile with the cream sign (post, top bar, hangers, panel),
 * the same artwork as components/auth/AppIcon and the shipped
 * favicon / PWA / store icons — next to the serif (Fraunces)
 * wordmark. It supersedes the v3.0 line-drawn sign-post mark
 * (Chase, 2026-12-19: "update icon thats everywhere else as well").
 *
 * The tile is self-contained (its own green field), so the mark
 * renders identically on light and dark surfaces and `light`
 * now only switches the wordmark color.
 */
export function LogoMark({
  className = "h-8 w-8",
}: {
  className?: string;
  /** Kept for call-site compatibility; the tile needs no variant. */
  light?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      role="img"
      aria-label="Soldview app icon"
    >
      <rect width="120" height="120" rx="27" fill="#1D4634" />
      <rect x="27" y="22" width="11" height="78" rx="5.5" fill="#FAF7F0" />
      <rect x="27" y="22" width="67" height="11" rx="5.5" fill="#FAF7F0" />
      <rect x="52" y="33" width="6" height="9" fill="#FAF7F0" />
      <rect x="80" y="33" width="6" height="9" fill="#FAF7F0" />
      <rect x="44" y="42" width="48" height="34" rx="7" fill="#FAF7F0" />
    </svg>
  );
}

export default function Logo({
  light = false,
  markClassName = "h-8 w-8",
  wordmarkClassName = "text-[1.7rem]",
}: {
  light?: boolean;
  markClassName?: string;
  wordmarkClassName?: string;
}) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark className={markClassName} light={light} />
      <span
        className={`font-display font-semibold leading-none tracking-tight ${
          light ? "text-cream" : "text-forest"
        } ${wordmarkClassName}`}
      >
        {platformConfig.brand.name}
      </span>
    </span>
  );
}
