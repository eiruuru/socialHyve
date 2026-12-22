import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useDocumentMeta } from '@/components/DocumentMeta';
import { EmptyHiveState } from '@/components/EmptyHiveState';
import { AppPage, BandTabs, PageBand } from '@/components/shell/AppPage';
import { Button } from '@/components/ui/button';
import { AddPersonDialog } from '@/features/people/AddPersonDialog';
import { InviteRow } from '@/features/people/InviteRow';
import { PersonRow } from '@/features/people/PersonRow';
import { usePeople } from '@/features/people/usePeople';
import { useClient } from '@/lib/clientContext';
import { PAGE_DESCRIPTIONS } from '@/lib/pageMeta';
import { useWorkspace } from '@/lib/WorkspaceContext';

/** The team and the clients' people in one list. */
export default function PeoplePage() {
  useDocumentMeta({ title: 'People', description: PAGE_DESCRIPTIONS.people });
  const { clients } = useClient();
  const { workspace } = useWorkspace();
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useState(false);
  const { data, isLoading, error, run, add, remind, cancelInvite } = usePeople();

  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const requested = params.get('show');
  const show = requested === 'team' || clientNames.has(requested) ? requested : 'all';
  const isClient = clientNames.has(show);

  const people = (data?.people || []).filter((person) => {
    if (show === 'team') return !!person.team;
    if (isClient) return person.manages.includes(show) || person.clients.some((row) => row.clientId === show);
    return person.team || person.clients.some((row) => clientNames.has(row.clientId));
  });
  const invites = (data?.invites || []).filter((invite) => {
    if (invite.kind === 'team') return show !== 'all' ? show === 'team' : invite.organization_id === workspace?.id;
    return isClient ? invite.client_id === show : show === 'all' && clientNames.has(invite.client_id);
  });
  const target = (invite) => (invite.kind === 'team' ? workspace?.name || 'your workspace' : clientNames.get(invite.client_id));

  return (
    <AppPage>
      <PageBand
        title="People"
        subtitle="Your team and your clients' people, and what each of them can do."
        actions={<Button onClick={() => setAdding(true)}><Plus className="h-4 w-4" aria-hidden /> Add someone</Button>}
      >
        <BandTabs
          label="Which people"
          tabs={[{ id: 'all', label: 'Everyone' }, { id: 'team', label: 'Team' }, ...clients.map((client) => ({ id: client.id, label: client.name }))]}
          value={show}
          onChange={(id) => setParams(id === 'all' ? {} : { show: id }, { replace: true })}
        />
      </PageBand>

      {error ? <p role="alert" className="rounded-[20px] bg-rust-pale px-5 py-4 text-rust">The list could not be loaded: {error.message}</p> : null}
      {isLoading ? <div className="h-64 rounded-[20px] bg-neutral-100" aria-label="Loading people" /> : people.length || invites.length ? (
        <ul className="divide-y divide-neutral-200 overflow-hidden rounded-[20px] border border-neutral-200 bg-white">
          {invites.map((invite) => <InviteRow key={invite.id} invite={invite} targetName={target(invite)} onRemind={() => remind(invite, target(invite))} onCancel={() => cancelInvite(invite)} />)}
          {people.map((person) => <PersonRow key={person.id} person={person} clients={clients} clientNames={clientNames} run={run} />)}
        </ul>
      ) : error ? null : (
        <EmptyHiveState
          title={isClient ? `Nobody from ${clientNames.get(show)} yet` : 'Nobody here yet'}
          description={isClient ? 'Clients can also answer from a review link, with no login at all.' : undefined}
          action={<Button onClick={() => setAdding(true)}>Add someone</Button>}
        />
      )}
      <AddPersonDialog open={adding} onOpenChange={setAdding} clients={clients} startClientId={isClient ? show : null} add={add} />
    </AppPage>
  );
}
