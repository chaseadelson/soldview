/**
 * The booking-start illustration from the owner's mockups: a white
 * sign post with a deep-green FOR SALE panel hanging from the bar
 * and a tuft of grass at the base. Recreated as a simple inline SVG
 * (no image asset, no external fetch).
 */
export default function SignIllustration({
  className = "h-44 w-44",
}: {
  className?: string;
}) {
  return (
    <svg viewBox="0 0 200 180" className={className} role="img" aria-label="Soldview sign post illustration">
      {/* soft ground shadow */}
      <ellipse cx="100" cy="164" rx="62" ry="7" fill="#1D4634" opacity="0.10" />
      {/* post */}
      <rect x="62" y="18" width="11" height="140" rx="4" fill="#FFFFFF" stroke="#E3DCCB" strokeWidth="2" />
      {/* post cap */}
      <rect x="58" y="12" width="19" height="10" rx="4" fill="#FFFFFF" stroke="#E3DCCB" strokeWidth="2" />
      {/* crossbar */}
      <rect x="62" y="24" width="106" height="11" rx="5" fill="#FFFFFF" stroke="#E3DCCB" strokeWidth="2" />
      {/* chains */}
      <line x1="96" y1="35" x2="96" y2="48" stroke="#9AA79B" strokeWidth="2.5" />
      <line x1="140" y1="35" x2="140" y2="48" stroke="#9AA79B" strokeWidth="2.5" />
      {/* panel */}
      <rect x="80" y="48" width="76" height="62" rx="7" fill="#1D4634" />
      <rect x="80" y="48" width="76" height="62" rx="7" fill="none" stroke="#17402E" strokeWidth="2" />
      {/* roof glyph */}
      <path d="M118 60 128.5 69.5h-4.6L118 64.2l-5.9 5.3h-4.6L118 60Z" fill="#FAF7F0" />
      <text
        x="118"
        y="90"
        textAnchor="middle"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontWeight="700"
        fontSize="14.5"
        letterSpacing="1"
        fill="#FAF7F0"
      >
        FOR
      </text>
      <text
        x="118"
        y="106"
        textAnchor="middle"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontWeight="700"
        fontSize="14.5"
        letterSpacing="1"
        fill="#FAF7F0"
      >
        SALE
      </text>
      {/* grass tufts at the base */}
      <g stroke="#5B7F5E" strokeWidth="3" strokeLinecap="round" fill="none">
        <path d="M52 162 C 50 152, 46 146, 42 141" />
        <path d="M58 162 C 58 151, 56 144, 53 137" />
        <path d="M84 162 C 85 153, 88 147, 92 142" />
        <path d="M90 162 C 92 154, 96 149, 100 145" />
        <path d="M140 162 C 139 154, 141 148, 144 143" />
        <path d="M147 162 C 148 155, 151 150, 155 146" />
      </g>
      <g stroke="#B9CBA6" strokeWidth="3" strokeLinecap="round" fill="none">
        <path d="M66 162 C 67 155, 70 150, 73 146" />
        <path d="M128 162 C 128 155, 130 150, 133 145" />
      </g>
    </svg>
  );
}
