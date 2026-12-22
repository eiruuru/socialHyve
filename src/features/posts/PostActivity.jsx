import { Disclosure } from '@/components/ui/Disclosure';
import { format } from 'date-fns';
import { formatActivityDetail } from './postActivityUtils';

/** Who did what, newest first, folded away until someone needs it. */
export function PostActivity({ activity = [] }) {
  if (!activity.length) return null;
  return (
    <Disclosure className="rounded-[20px] border border-neutral-200 bg-white px-5 py-3" summaryClassName="font-display text-xl font-semibold" label="History">
      <ul className="mb-2 mt-3 space-y-2.5">
        {activity.map((entry) => (
          <li key={entry.id} className="flex gap-3 text-sm">
            <span className="w-28 shrink-0 text-neutral-500">{format(new Date(entry.created_at), 'd MMM, h:mm a')}</span>
            <span className="min-w-0 break-words">{formatActivityDetail(entry)}</span>
          </li>
        ))}
      </ul>
    </Disclosure>
  );
}
