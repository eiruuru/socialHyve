import { cn } from '@/lib/utils';

const VARIANTS = {
  draft: 'bg-neutral-100 text-neutral-600',
  pending: 'bg-honey-light text-honey-dark',
  approved: 'bg-moss-pale text-status-published',
  changes: 'bg-rust-pale text-rust',
  changes_requested: 'bg-rust-pale text-rust',
  scheduled: 'bg-ink text-white',
  published: 'bg-moss-pale text-status-published',
  failed: 'bg-rust-pale text-rust',
  publishing: 'bg-honey-light text-honey-dark',
  approved_draft: 'bg-honey-light text-honey-dark',
  default: 'bg-neutral-100 text-neutral-600',
  facebook: 'bg-neutral-100 text-ink',
  instagram: 'bg-neutral-100 text-ink',
};

const DOT_COLORS = {
  draft: 'bg-status-draft',
  pending: 'bg-status-pending',
  approved: 'bg-status-approved',
  changes: 'bg-status-changes',
  changes_requested: 'bg-status-changes',
  scheduled: 'bg-honey',
  published: 'bg-status-published',
  failed: 'bg-status-changes',
  publishing: 'bg-status-pending',
  approved_draft: 'bg-honey-dark',
};

const LABELS = {
  draft: 'Draft',
  pending: 'Pending review',
  approved: 'Approved',
  changes: 'Changes requested',
  changes_requested: 'Changes requested',
  scheduled: 'Scheduled',
  published: 'Published',
  failed: 'Failed',
  publishing: 'Publishing…',
  approved_draft: 'Approved · needs schedule',
  pending_publish: 'Pending publish',
};

export function StatusBadge({ variant = 'default', label, className, showDot = true }) {
  const displayLabel = label || LABELS[variant] || variant;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
        VARIANTS[variant] || VARIANTS.default,
        className
      )}
    >
      {showDot && DOT_COLORS[variant] && (
        <span className={cn('h-1.5 w-1.5 rounded-full', DOT_COLORS[variant])} />
      )}
      {displayLabel}
    </span>
  );
}

export { LABELS as STATUS_LABELS };
