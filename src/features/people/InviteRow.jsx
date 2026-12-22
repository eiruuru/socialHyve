import { differenceInCalendarDays } from 'date-fns';
import { Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatRoleLabel } from '@/lib/clientRoles';
import { showToast } from '@/lib/toast';
import { inviteLink } from './usePeople';

/** Somebody who has not said yes. */
export function InviteRow({ invite, targetName, onRemind, onCancel }) {
  const days = differenceInCalendarDays(new Date(invite.expires_at), new Date());
  const copy = () => navigator.clipboard.writeText(inviteLink(invite))
    .then(() => showToast({ title: 'Invite link copied', variant: 'success' }))
    .catch(() => showToast({ title: 'Could not copy the link', variant: 'error' }));
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3.5 md:gap-4 md:px-5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center text-neutral-500"><Mail className="h-5 w-5" aria-hidden /></span>
      <span className="min-w-0 flex-1 basis-40">
        <span className="block truncate font-semibold">{invite.email}</span>
        <span className="block text-sm text-neutral-500">
          Invited as {formatRoleLabel(invite.role)} at {targetName}. {days <= 0 ? 'Ends today.' : `Ends in ${days} ${days === 1 ? 'day' : 'days'}.`}
        </span>
      </span>
      <span className="flex flex-wrap gap-1">
        <Button size="sm" variant="outline" onClick={copy}>Copy link</Button>
        <Button size="sm" variant="ghost" onClick={onRemind}>Send again</Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>
      </span>
    </li>
  );
}
