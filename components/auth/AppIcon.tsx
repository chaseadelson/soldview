// Soldview app icon (green, cream sign) as an inline SVG.
export default function AppIcon({ size = 76 }: { size?: number }) {
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} role="img" aria-label="Soldview">
      <rect width="120" height="120" rx="27" fill="#1D4634" />
      <rect x="27" y="22" width="11" height="78" rx="5.5" fill="#FAF7F0" />
      <rect x="27" y="22" width="67" height="11" rx="5.5" fill="#FAF7F0" />
      <rect x="52" y="33" width="4" height="9" fill="#FAF7F0" />
      <rect x="80" y="33" width="4" height="9" fill="#FAF7F0" />
      <rect x="44" y="42" width="48" height="34" rx="7" fill="#FAF7F0" />
    </svg>
  );
}
