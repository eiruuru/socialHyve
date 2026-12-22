import { formatScheduledLabel } from '@/lib/scheduleTime';

const HIDDEN_CLIENT_ACTIONS = new Set(['assignee', 'review_link']);
const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T[\d:.+-]+Z?$/;

export function formatActivityDetail(entry) {
  const text = entry.detail || entry.action || '';
  const scheduled = text.match(/^Scheduled for (.+)$/);
  if (scheduled && ISO_TIMESTAMP.test(scheduled[1])) {
    return `Scheduled for ${formatScheduledLabel(scheduled[1]) || scheduled[1]}`;
  }
  if (/^Duplicated from /.test(text)) return 'Copied from another post';
  return text.replace(/_/g, ' ');
}

export function filterClientActivity(entries) {
  return (entries || []).filter((entry) => {
    if (HIDDEN_CLIENT_ACTIONS.has(entry.action)) return false;
    if (entry.action === 'comment' && entry.detail === 'Added internal comment') return false;
    return true;
  });
}
