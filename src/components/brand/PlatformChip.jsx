import { Facebook, Instagram } from 'lucide-react';
import { cn } from '@/lib/utils';

const ICON_ONLY_SIZE = {
  sm: ['h-5 w-5', 'h-3 w-3'],
  md: ['h-7 w-7', 'h-4 w-4'],
  lg: ['h-9 w-9', 'h-5 w-5'],
};

export function PlatformChip({ platform, className, iconOnly = false, iconSize = 'sm' }) {
  const label = platform === 'facebook' ? 'Facebook' : 'Instagram';
  const Icon = platform === 'facebook' ? Facebook : Instagram;

  if (iconOnly) {
    const [box, icon] = ICON_ONLY_SIZE[iconSize] ?? ICON_ONLY_SIZE.sm;
    return (
      <span
        className={cn('inline-flex shrink-0 items-center justify-center rounded-full bg-ink text-white', box, className)}
        title={label}
      >
        <Icon className={icon} aria-label={label} />
      </span>
    );
  }

  return (
    <span
      className={cn('inline-flex items-center gap-1.5 rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white', className)}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {label}
    </span>
  );
}
