interface SparksProps {
  className?: string;
  color?: string;
}

/**
 * Playful hand-drawn 3-stroke spark burst matching Crumbo's signature card accents.
 */
export function Sparks({ className = '', color = 'var(--t-spark, #ffb951)' }: SparksProps) {
  return (
    <svg
      viewBox="0 0 36 32"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none ${className}`}
    >
      <path
        d="M5 20L12 11"
        stroke={color}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M17 17L22 5"
        stroke={color}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M24 25L32 19"
        stroke={color}
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Curved dashed handwritten arrow pointing from handwritten callouts into photos.
 */
export function CurvedArrow({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 84 44" fill="none" aria-hidden="true" className={className}>
      <path
        d="M6 6C24 24 46 32 76 32"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeDasharray="6 7"
      />
      <path
        d="M67 24L77 32L67 39"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
