import { cn } from '@/lib/utils';

export function HexMark({ className, variant = 'default', size = 34 }) {
  const isDark = variant === 'dark';
  const isCheck = variant === 'check';

  if (isCheck) {
    return (
      <span className={cn('inline-flex', className)} style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" className="h-full w-full">
          <polygon points="50,3 93,26 93,74 50,97 7,74 7,26" fill="#231F20" />
          <path d="M32 50 L45 63 L70 35" fill="none" stroke="#F8C025" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }

  const ink = isDark ? '#FFF8F0' : '#231F20';
  return (
    <span className={cn('inline-flex', className)} style={{ width: size, height: size * 1.1 }}>
      <svg viewBox="0 -4 108 114" className="h-full w-full" aria-hidden>
        <polygon points="50,12 84,31.5 84,70.5 50,90 16,70.5 16,31.5" fill="none" stroke={ink} strokeWidth="13" strokeLinejoin="round" />
        <path d="M12 64 Q17 80 4 96 Q22 88 30 78 Z" fill={ink} />
        <polyline points="35,43 44,50 35,57" fill="none" stroke={ink} strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points="65,43 56,50 65,57" fill="none" stroke={ink} strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M82 8 a14 14 0 0 1 12 12" fill="none" stroke="#F8C025" strokeWidth="6" strokeLinecap="round" />
        <path d="M82 0 a24 24 0 0 1 20 20" fill="none" stroke="#F8C025" strokeWidth="6" strokeLinecap="round" />
      </svg>
    </span>
  );
}
