// Soldview app icon as an inline SVG. Two variants: the green tile
// with a cream sign (default, on light backgrounds) and the cream
// tile with a green sign (on the green welcome screen).
export default function AppIcon({
  size = 76,
  variant = "green",
}: {
  size?: number;
  variant?: "green" | "cream";
}) {
  const bg = variant === "cream" ? "#FAF7F0" : "#1D4634";
  const fg = variant === "cream" ? "#1D4634" : "#FAF7F0";
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} role="img" aria-label="Soldview">
      <rect width="120" height="120" rx="27" fill={bg} />
      <rect x="27" y="22" width="11" height="78" rx="5.5" fill={fg} />
      <rect x="27" y="22" width="67" height="11" rx="5.5" fill={fg} />
      <rect x="52" y="33" width="4" height="9" fill={fg} />
      <rect x="80" y="33" width="4" height="9" fill={fg} />
      <rect x="44" y="42" width="48" height="34" rx="7" fill={fg} />
    </svg>
  );
}
