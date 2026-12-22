import { supabase } from './supabase';
import { listOrganizationInvites, listOrganizationMembers } from './organization';

const PERSON = '*, profiles(id, email, full_name)';

async function rows(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

/**
 * Everyone in one list: the team, client people, and open invites. Somebody who
 * looks after or belongs to several clients shows up once.
 */
export async function listPeople() {
  const now = new Date().toISOString();
  const [team, teamInvites, clientMembers, clientInvites, managed] = await Promise.all([
    listOrganizationMembers(),
    listOrganizationInvites(),
    rows(supabase.from('client_members').select(PERSON)),
    rows(supabase.from('client_invites').select('*').gt('expires_at', now).order('created_at', { ascending: false })),
    rows(supabase.from('manager_client_assignments').select('client_id, user_id')),
  ]);
  return {
    people: groupPeople({ team, clientMembers, managed }),
    invites: [
      ...teamInvites.filter((invite) => invite.expires_at > now).map((invite) => ({ ...invite, kind: 'team' })),
      ...clientInvites.map((invite) => ({ ...invite, kind: 'client' })),
    ],
  };
}

export function groupPeople({ team, clientMembers, managed }) {
  const people = new Map();
  const person = (row) => {
    if (!people.has(row.user_id)) {
      people.set(row.user_id, { id: row.user_id, name: row.profiles?.full_name || '', email: row.profiles?.email || '', team: null, manages: [], clients: [] });
    }
    return people.get(row.user_id);
  };
  team.forEach((row) => { person(row).team = row.role; });
  clientMembers.forEach((row) => { person(row).clients.push({ clientId: row.client_id, role: row.role }); });
  managed.forEach((row) => { people.get(row.user_id)?.manages.push(row.client_id); });

  const rank = { owner: 0, admin: 1, manager: 2, editor: 3 };
  const label = (item) => (item.name || item.email).toLowerCase();
  return [...people.values()].sort((a, b) => (rank[a.team] ?? 9) - (rank[b.team] ?? 9) || label(a).localeCompare(label(b)));
}
