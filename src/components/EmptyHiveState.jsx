import { HexMark } from '@/components/brand/HexMark';

export function EmptyHiveState({ title = 'Nothing here yet', description, action, compact = false }) {
  return (
    <div className={compact ? 'py-8 text-center' : 'flex flex-col items-center justify-center py-16 text-center'}>
      <HexMark size={compact ? 40 : 56} className="mx-auto mb-4" />
      <p className={compact ? 'text-sm font-semibold text-neutral-600' : 'font-display text-xl font-semibold text-ink'}>{title}</p>
      {description && <p className="mt-1.5 max-w-md text-pretty text-sm text-neutral-500">{description}</p>}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
