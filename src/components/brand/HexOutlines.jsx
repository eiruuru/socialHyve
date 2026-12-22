const HEX = 'M50 4 L90 27 L90 73 L50 96 L10 73 L10 27 Z';

/** Hexagon outlines, honey by default. Decoration only. */
export function HexOutlines({ className, color = '#F8C025' }) {
  return (
    <svg aria-hidden viewBox="0 0 260 260" className={className} fill="none" stroke={color}>
      <path d={HEX} transform="translate(90 10) scale(1.3)" strokeWidth="9" />
      <path d={HEX} transform="translate(150 140) scale(1.1)" strokeWidth="10" opacity="0.9" />
      <path d={HEX} transform="translate(10 150) scale(1.1)" strokeWidth="10" opacity="0.35" />
    </svg>
  );
}
