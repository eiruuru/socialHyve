const HEX = 'M50 4 L90 27 L90 73 L50 96 L10 73 L10 27 Z';

/** Honey hexagon outlines, for dark panels. Decoration only. */
export function HexOutlines({ className }) {
  return (
    <svg aria-hidden viewBox="0 0 260 260" className={className} fill="none" stroke="#F8C025">
      <path d={HEX} transform="translate(90 10) scale(1.3)" strokeWidth="9" />
      <path d={HEX} transform="translate(150 140) scale(1.1)" strokeWidth="10" opacity="0.9" />
      <path d={HEX} transform="translate(10 150) scale(1.1)" strokeWidth="10" opacity="0.35" />
    </svg>
  );
}
