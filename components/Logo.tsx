import { platformConfig } from "@/lib/config";

/**
 * The Soldview brand lockup (v3.0): the sign-post mark from the
 * owner's mockups — a post with a top bar and a panel hanging from
 * it — drawn as inline SVG in deep forest green, next to the serif
 * (Fraunces) wordmark. `light` renders the mark in cream for dark
 * green surfaces. The little roof glyph cut into the panel echoes
 * the FOR SALE panels in the mocks.
 */
export function LogoMark({
  className = "h-8 w-8",
  light = false,
}: {
  className?: string;
  light?: boolean;
}) {
  const main = light ? "#FAF7F0" : "#1D4634";
  const glyph = light ? "#1D4634" : "#FAF7F0";
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      role="img"
      aria-label="Soldview sign-post mark"
    >
      {/* post */}
      <rect x="7" y="5" width="4.6" height="38" rx="2.3" fill={main} />
      {/* top bar */}
      <rect x="7" y="5" width="35" height="4.6" rx="2.3" fill={main} />
      {/* hangers */}
      <rect x="21" y="9.6" width="1.8" height="4.4" fill={main} />
      <rect x="33" y="9.6" width="1.8" height="4.4" fill={main} />
      {/* hanging panel */}
      <rect x="16" y="14" width="24" height="17" rx="2.5" fill={main} />
      {/* roof glyph cut into the panel */}
      <path
        d="M28 18.6 33.4 23.4h-3.1L28 21.3l-2.3 2.1h-3.1L28 18.6Z"
        fill={glyph}
      />
      {/* ground tick */}
      <rect x="3.5" y="41.5" width="11.6" height="2.6" rx="1.3" fill={main} opacity="0.75" />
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
