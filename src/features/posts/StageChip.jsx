import { cn } from '@/lib/utils';
import { STAGES } from './postStage';

export function StageChip({ stage, className }) {
  const meta = STAGES[stage] ?? STAGES.draft;
  return (
    <span className={cn('inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold', meta.chip, className)}>
      {meta.label}
    </span>
  );
}

export function StageDot({ stage, className }) {
  const meta = STAGES[stage] ?? STAGES.draft;
  return <span className={cn('h-2.5 w-2.5 shrink-0 rounded-full', meta.dot, className)} title={meta.label} aria-hidden />;
}
