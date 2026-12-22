import { cn } from '@/lib/utils';

const TONES = ['bg-honey text-ink', 'bg-[#F3C7BD] text-ink', 'bg-[#BCD4C3] text-ink', 'bg-[#D6C8B3] text-ink', 'bg-[#BBC9CD] text-ink'];

function toneFor(name) {
  let sum = 0;
  for (const ch of name) sum += ch.charCodeAt(0);
  return TONES[sum % TONES.length];
}

/** Hexagon with initials, for clients and people. */
export function HexAvatar({ name = '', size = 36, className }) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const initials = (words.length > 1 ? words[0][0] + words[1][0] : (words[0] || '?').slice(0, 2)).toUpperCase();
  return (
    <span
      aria-hidden
      className={cn('inline-flex shrink-0 items-center justify-center font-display font-semibold leading-none', toneFor(name), className)}
      style={{
        width: size,
        height: size * 1.08,
        fontSize: Math.max(11, size * 0.34),
        clipPath: 'polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)',
      }}
    >
      {initials}
    </span>
  );
}
