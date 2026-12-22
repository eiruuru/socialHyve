import { useState } from 'react';
import { UpgradeToProBanner } from '@/components/billing/UpgradeToProBanner';
import { Button } from '@/components/ui/button';
import { DialogContent, DialogDescription, DialogHeader, DialogRoot, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useMembership } from '@/lib/membershipContext';
import { showToast } from '@/lib/toast';
import { useWorkspace } from '@/lib/WorkspaceContext';
import { cn } from '@/lib/utils';
import { CLIENT_ROLES, TEAM_ROLES } from './roles';
import { inviteLink } from './usePeople';

function Choice({ name, checked, onChange, label, detail, type = 'radio' }) {
  return (
    <label className={cn('flex min-h-11 cursor-pointer items-start gap-3 rounded-[14px] border px-3.5 py-3 transition-colors', checked ? 'border-ink bg-neutral-50' : 'border-neutral-200 hover:border-neutral-400')}>
      <input type={type} name={name} checked={checked} onChange={onChange} className="mt-0.5 h-4 w-4 shrink-0 accent-ink" />
      <span className="min-w-0">
        <span className="block font-semibold leading-tight">{label}</span>
        {detail ? <span className="mt-0.5 block text-sm text-neutral-600">{detail}</span> : null}
      </span>
    </label>
  );
}

function AddPerson({ clients, startClientId, add, onDone }) {
  const { canManageTeam, canUseTeam, canUseClientMembers } = useMembership();
  const { workspace } = useWorkspace();
  const [kind, setKind] = useState(startClientId || !canManageTeam ? 'client' : 'team');
  const [email, setEmail] = useState('');
  const [teamRole, setTeamRole] = useState('editor');
  const [clientRole, setClientRole] = useState(CLIENT_ROLES[0].value);
  const [clientIds, setClientIds] = useState(startClientId ? [startClientId] : clients.length === 1 ? [clients[0].id] : []);
  const [busy, setBusy] = useState(false);
  const [invite, setInvite] = useState(null);

  const isTeam = kind === 'team';
  const allowed = isTeam ? canUseTeam : canUseClientMembers;
  const roles = isTeam ? TEAM_ROLES : CLIENT_ROLES;
  const role = isTeam ? teamRole : clientRole;
  const address = email.trim().toLowerCase();

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    const result = await add({ kind, email: address, role, clients: clients.filter((client) => clientIds.includes(client.id)), workspaceName: workspace?.name });
    setBusy(false);
    if (!result) return;
    if (result.invites.length) {
      setInvite(result.invites[0]);
      return;
    }
    showToast({ title: `${address} is in`, description: 'They already had an account, so they can start right away.', variant: 'success' });
    onDone();
  };

  if (invite) {
    return (
      <>
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{invite.emailSent ? 'Invite sent' : 'Send them this link'}</DialogTitle>
          <DialogDescription>
            {invite.emailSent ? `We emailed ${invite.email}. You can also send the link yourself.` : `The email could not be sent, so send this to ${invite.email} yourself.${invite.copied ? ' It is already copied.' : ''}`} It works for 7 days.
          </DialogDescription>
        </DialogHeader>
        <input readOnly aria-label="Invite link" value={inviteLink(invite)} onFocus={(event) => event.target.select()} className="h-12 w-full rounded-[12px] border border-neutral-300 bg-neutral-50 px-3 font-mono text-sm" />
        <div><Button onClick={onDone}>Done</Button></div>
      </>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <DialogHeader>
        <DialogTitle className="font-display text-2xl">Add someone</DialogTitle>
        <DialogDescription>People with an account can start right away. Everyone else gets an invite.</DialogDescription>
      </DialogHeader>
      {canManageTeam ? (
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">Who are they?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            <Choice name="kind" label="On my team" checked={isTeam} onChange={() => setKind('team')} />
            <Choice name="kind" label="From a client" checked={!isTeam} onChange={() => setKind('client')} />
          </div>
        </fieldset>
      ) : null}
      {!allowed ? <UpgradeToProBanner feature={isTeam ? 'Team invites' : 'Client member invites'} /> : (
        <>
          <div>
            <label htmlFor="person-email" className="mb-1.5 block text-sm font-semibold">Email</label>
            <Input id="person-email" type="email" required autoComplete="off" value={email} onChange={(event) => setEmail(event.target.value)} placeholder={isTeam ? 'name@youragency.com' : 'name@theirbrand.com'} />
          </div>
          {!isTeam ? (
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold">Which client?</legend>
              <div className="grid max-h-48 gap-2 overflow-y-auto sm:grid-cols-2">
                {clients.map((client) => (
                  <Choice
                    key={client.id}
                    type="checkbox"
                    label={client.name}
                    checked={clientIds.includes(client.id)}
                    onChange={() => setClientIds(clientIds.includes(client.id) ? clientIds.filter((id) => id !== client.id) : [...clientIds, client.id])}
                  />
                ))}
              </div>
            </fieldset>
          ) : null}
          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold">What can they do?</legend>
            <div className="grid gap-2">
              {roles.map((item) => (
                <Choice key={item.value} name="role" label={item.label} detail={item.can} checked={role === item.value} onChange={() => (isTeam ? setTeamRole : setClientRole)(item.value)} />
              ))}
            </div>
          </fieldset>
          <Button type="submit" disabled={busy || !address || (!isTeam && !clientIds.length)}>{busy ? 'Adding…' : 'Add them'}</Button>
        </>
      )}
    </form>
  );
}

export function AddPersonDialog({ open, onOpenChange, ...props }) {
  return (
    <DialogRoot open={open} onOpenChange={onOpenChange}>
      <DialogContent className="space-y-5">
        {open ? <AddPerson {...props} onDone={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </DialogRoot>
  );
}
