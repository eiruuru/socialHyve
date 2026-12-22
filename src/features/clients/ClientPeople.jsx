import { useState } from 'react';
import { Link } from 'react-router-dom';
import { HexAvatar } from '@/components/brand/HexAvatar';
import { Button } from '@/components/ui/button';
import { AddPersonDialog } from '@/features/people/AddPersonDialog';
import { usePeople } from '@/features/people/usePeople';
import { formatRoleLabel } from '@/lib/clientRoles';
import { ClientSection } from './ClientSection';

/** Who can see this client: their own people, and the managers who look after them. */
export function ClientPeople({ client, clients }) {
  const [adding, setAdding] = useState(false);
  const { data, isLoading, add } = usePeople();
  const people = (data?.people || []).flatMap((person) => {
    const membership = person.clients.find((row) => row.clientId === client.id);
    if (membership) return [{ ...person, what: formatRoleLabel(membership.role) }];
    return person.manages.includes(client.id) ? [{ ...person, what: 'Your manager' }] : [];
  });
  const invited = (data?.invites || []).filter((invite) => invite.client_id === client.id);

  return (
    <ClientSection title="People" action={<Button size="sm" variant="outline" onClick={() => setAdding(true)}>Add someone</Button>}>
      {isLoading ? <div className="h-16 rounded-[14px] bg-neutral-100" aria-label="Loading people" /> : people.length || invited.length ? (
        <>
          <ul className="space-y-3">
            {people.map((person) => (
              <li key={person.id} className="flex items-center gap-3">
                <HexAvatar name={person.name || person.email || '?'} size={36} />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{person.name || person.email}</span>
                  <span className="block text-sm text-neutral-500">{person.what}</span>
                </span>
              </li>
            ))}
            {invited.map((invite) => (
              <li key={invite.id} className="text-sm text-neutral-600"><span className="font-semibold">{invite.email}</span> is invited</li>
            ))}
          </ul>
          <Link to={`/app/people?show=${client.id}`} className="mt-4 inline-flex min-h-10 items-center text-sm font-semibold text-honey-dark underline underline-offset-4">Change what they can do</Link>
        </>
      ) : <p className="text-neutral-600">Nobody has a login yet. That is fine: a review link works without one.</p>}
      <AddPersonDialog open={adding} onOpenChange={setAdding} clients={clients} startClientId={client.id} add={add} />
    </ClientSection>
  );
}
