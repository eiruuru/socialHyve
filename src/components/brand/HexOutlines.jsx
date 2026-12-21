/** Decorative honey hexagon outlines for ink panels (from the HiveMNL mark). */
export default function HexOutlines({ className = "" }) {
  const hex = "M50 4 L90 27 L90 73 L50 96 L10 73 L10 27 Z";
  return (
    <svg aria-hidden viewBox="0 0 260 260" className={className} fill="none">
      <path d={hex} transform="translate(90 10) scale(1.3)" stroke="var(--honey)" strokeWidth="9" />
      <path d={hex} transform="translate(150 140) scale(1.1)" stroke="var(--honey)" strokeWidth="10" opacity="0.9" />
      <path d={hex} transform="translate(10 150) scale(1.1)" stroke="var(--honey)" strokeWidth="10" opacity="0.35" />
    </svg>
  );
}
