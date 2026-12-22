import { cn } from '@/lib/utils';

/** socialHyve mark: one hive cell whose stinger is a speech-bubble tail, with bee eyes and signal arcs. */
export function HexMark({ className, variant = 'default', size = 34 }) {
  const line = variant === 'dark' ? '#FFF8F0' : '#231F20';

  return (
    <span className={cn('inline-flex shrink-0', className)} style={{ width: size, height: size }} aria-hidden>
      <svg viewBox="0 -6 108 108" className="h-full w-full" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="50,12 84,31.5 84,70.5 50,90 16,70.5 16,31.5" stroke={line} strokeWidth="13" />
        <path d="M12 64 Q17 80 4 96 Q22 88 30 78 Z" fill={line} />
        <polyline points="35,43 44,50 35,57" stroke={line} strokeWidth="6.5" />
        <polyline points="65,43 56,50 65,57" stroke={line} strokeWidth="6.5" />
        <path d="M82 8 a14 14 0 0 1 12 12" stroke="#F8C025" strokeWidth="6" />
        <path d="M82 0 a24 24 0 0 1 20 20" stroke="#F8C025" strokeWidth="6" />
      </svg>
    </span>
  );
}
