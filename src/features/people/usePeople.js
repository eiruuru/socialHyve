import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/lib/AuthContext';
import { formatRoleLabel } from '@/lib/clientRoles';
import {
  addOrInviteClientMember,
  addOrInviteOrganizationMember,
  buildClientInviteLink,
  buildOrganizationInviteLink,
  deliverInviteLink,
  resendClientInviteReminder,
  revokeClientInvite,
  revokeOrganizationInvite,
} from '@/lib/organization';
import { listPeople } from '@/lib/people';
import { showToast } from '@/lib/toast';

export const inviteLink = (invite) => (invite.kind === 'team' ? buildOrganizationInviteLink(invite.token) : buildClientInviteLink(invite.token));

/** Everyone, plus the things you can do to them. Every action reloads the list. */
export function usePeople({ enabled = true } = {}) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const query = useQuery({ queryKey: ['people'], queryFn: listPeople, enabled });

  const run = async (action, { done, fail = 'That did not work' } = {}) => {
    try {
      const result = await action();
      ['people', 'org-members', 'org-managers', 'client-managers'].forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
      if (done) showToast({ title: done, variant: 'success' });
      return result ?? true;
    } catch (err) {
      showToast({ title: fail, description: err.message, variant: 'error' });
      return false;
    }
  };

  const deliver = (invite, targetName) => deliverInviteLink({
    type: invite.kind === 'team' ? 'organization' : 'client',
    token: invite.token,
    email: invite.email,
    inviterName: user?.email,
    targetName,
    role: formatRoleLabel(invite.role),
  });

  /** Adds people who have an account, invites the rest. Returns the invites made. */
  const add = ({ kind, email, role, clients = [], workspaceName }) => run(async () => {
    const targets = kind === 'team' ? [null] : clients;
    const invites = [];
    for (const client of targets) {
      const result = kind === 'team' ? await addOrInviteOrganizationMember(email, role) : await addOrInviteClientMember(client.id, email, role);
      if (result.mode === 'invited') {
        const invite = { ...result.invite, kind };
        const { emailSent, copied } = await deliver(invite, client?.name || workspaceName);
        invites.push({ ...invite, emailSent, copied });
      }
    }
    return { invites };
  }, { fail: 'Could not add them' });

  const remind = (invite, targetName) => run(async () => {
    if (invite.kind === 'client') await resendClientInviteReminder(invite.id);
    const { emailSent, copied } = await deliver(invite, targetName);
    if (!emailSent && !copied) throw new Error('The email could not be sent. Use Copy link and send it yourself.');
    showToast({
      title: emailSent ? 'Invite sent again' : 'Invite link copied',
      description: emailSent ? undefined : 'The email could not be sent, so send them the link yourself.',
      variant: 'success',
    });
  }, { fail: 'Could not send it again' });

  const cancelInvite = (invite) => run(
    () => (invite.kind === 'team' ? revokeOrganizationInvite(invite.id) : revokeClientInvite(invite.id)),
    { done: 'Invite cancelled', fail: 'Could not cancel the invite' },
  );

  return { ...query, run, add, remind, cancelInvite };
}
