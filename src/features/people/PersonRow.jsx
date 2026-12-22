import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { HexAvatar } from '@/components/brand/HexAvatar';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useAuth } from '@/lib/AuthContext';
import { formatRoleLabel } from '@/lib/clientRoles';
import { useMembership } from '@/lib/membershipContext';
import {
  assignManagerToClient,
  canChangeOrganizationMemberRole,
  getAssignableOrgRoleOptions,
  removeClientMember,
  removeManagerFromClient,
  removeOrganizationMember,
  updateClientMemberRole,
  updateOrganizationMemberRole,
} from '@/lib/organization';
import { cn } from '@/lib/utils';
import { CLIENT_ROLES } from './roles';

const selectClass = 'h-11 rounded-full border border-neutral-300 bg-white px-4 text-sm font-semibold hover:border-ink disabled:opacity-60 md:h-10';

function access(person, clientNames) {
  const parts = [];
  if (person.team === 'manager') {
    const names = person.manages.map((id) => clientNames.get(id)).filter(Boolean);
    parts.push(names.length ? `Looks after ${names.join(', ')}` : 'No clients picked yet');
  } else if (person.team) parts.push('Every client');
  person.clients.forEach(({ clientId, role }) => {
    if (clientNames.has(clientId)) parts.push(`${formatRoleLabel(role)} at ${clientNames.get(clientId)}`);
  });
  return parts.join('. ');
}

/** One person on one line; opens to change what they can do. */
export function PersonRow({ person, clients, clientNames, run }) {
  const { user } = useAuth();
  const { orgRole, canManageTeam } = useMembership();
  const { confirm, dialog } = useConfirm();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const label = person.name || person.email || 'Someone without a name';
  const isMe = person.id === user?.id;
  const canChangeTeam = canManageTeam && !!person.team && canChangeOrganizationMemberRole({
    actorOrgRole: orgRole, actorUserId: user?.id, targetMember: { user_id: person.id, role: person.team },
  });
  const canOpen = canChangeTeam || (canManageTeam && person.clients.length > 0);

  const change = async (action, words) => {
    setBusy(true);
    await run(action, words);
    setBusy(false);
  };
  const removeFrom = async (where, action) => {
    const ok = await confirm({
      title: `Remove ${label}?`,
      description: `They can no longer open ${where}. What they wrote stays.`,
      confirmLabel: 'Remove',
      variant: 'destructive',
    });
    if (ok) await change(action, { done: 'Removed', fail: 'Could not remove them' });
  };

  const summary = (
    <>
      <HexAvatar name={label} size={40} />
      <span className="min-w-0 flex-1 basis-40">
        <span className="block truncate font-semibold">{label}{isMe ? ' (you)' : ''}</span>
        {person.name && person.email ? <span className="block truncate text-sm text-neutral-500">{person.email}</span> : null}
      </span>
      <span className="hidden min-w-0 flex-1 text-sm text-neutral-600 md:block">{access(person, clientNames)}</span>
      <span className="shrink-0 rounded-full bg-neutral-100 px-3 py-1 text-sm font-semibold">{person.team ? formatRoleLabel(person.team) : 'Client'}</span>
    </>
  );

  return (
    <li>
      {canOpen ? (
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-neutral-50 md:gap-4 md:px-5">
          {summary}
          <ChevronDown className={cn('h-4 w-4 shrink-0 text-neutral-500 transition-transform duration-150', open && 'rotate-180')} aria-hidden />
        </button>
      ) : <div className="flex items-center gap-3 px-4 py-3.5 md:gap-4 md:px-5 md:pr-[3.25rem]">{summary}</div>}

      {open && canOpen ? (
        <div className="space-y-5 px-4 pb-5 pt-1 md:pl-[4.75rem] md:pr-5">
          <p className="text-sm text-neutral-600 md:hidden">{access(person, clientNames)}</p>
          {canChangeTeam ? (
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-3 text-sm font-semibold">
                On the team as
                <select className={selectClass} value={person.team} disabled={busy} onChange={(event) => change(() => updateOrganizationMemberRole(person.id, event.target.value, { currentRole: person.team }), { done: 'Role changed', fail: 'Could not change the role' })}>
                  {getAssignableOrgRoleOptions(orgRole).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </label>
              {person.team !== 'owner' ? <Button size="sm" variant="ghost" className="text-rust" disabled={busy} onClick={() => removeFrom('this workspace', () => removeOrganizationMember(person.id))}>Remove from the team</Button> : null}
            </div>
          ) : null}
          {canChangeTeam && person.team === 'manager' ? (
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Looks after</legend>
              <div className="flex flex-wrap gap-2">
                {clients.map((client) => {
                  const on = person.manages.includes(client.id);
                  return (
                    <button
                      key={client.id}
                      type="button"
                      aria-pressed={on}
                      disabled={busy}
                      onClick={() => change(() => (on ? removeManagerFromClient(client.id, person.id) : assignManagerToClient(client.id, person.id)), { fail: 'Could not change their clients' })}
                      className={cn('h-11 rounded-full border px-4 text-sm font-semibold transition-colors md:h-10', on ? 'border-ink bg-ink text-white' : 'border-neutral-300 hover:border-ink')}
                    >
                      {client.name}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ) : null}
          {person.clients.filter(({ clientId }) => clientNames.has(clientId)).map(({ clientId, role }) => (
            <div key={clientId} className="flex flex-wrap items-center gap-2">
              <label className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold">
                At {clientNames.get(clientId)}
                <select className={selectClass} value={role} disabled={busy} onChange={(event) => change(() => updateClientMemberRole(clientId, person.id, event.target.value), { done: 'Role changed', fail: 'Could not change the role' })}>
                  {CLIENT_ROLES.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </label>
              <Button size="sm" variant="ghost" className="text-rust" disabled={busy} onClick={() => removeFrom(clientNames.get(clientId), () => removeClientMember(clientId, person.id))}>Remove</Button>
            </div>
          ))}
        </div>
      ) : null}
      {dialog}
    </li>
  );
}
