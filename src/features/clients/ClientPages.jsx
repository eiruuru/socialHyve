import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  listSocialAccounts,
  disconnectSocialAccount,
  disconnectAllSocialAccounts,
  setPrimarySocialAccount,
} from '@/lib/posts';
import { Button } from '@/components/ui/button';
import { SocialPageAvatar } from '@/components/brand/SocialPageAvatar';
import { MoreHorizontal, Plus } from 'lucide-react';
import { Menu, menuItemClass } from '@/components/shell/Menu';
import { cn } from '@/lib/utils';
import { AccountPickerModal } from '@/features/settings/AccountPickerModal';
import { AssignAccountsModal } from '@/features/settings/AssignAccountsModal';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { showToast } from '@/lib/toast';
import { ClientSection } from './ClientSection';

/** The Facebook pages and Instagram accounts this client posts to. */
export function ClientPages({ client }) {
  const queryClient = useQueryClient();
  const { confirm, dialog: confirmDialog } = useConfirm();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const { data: accounts = [], refetch, isLoading, isError, error: queryError } = useQuery({
    queryKey: ['social-accounts', client.id],
    queryFn: () => listSocialAccounts({ clientId: client.id }),
  });

  const fbAccounts = accounts.filter((a) => a.platform === 'facebook');
  const igAccounts = accounts.filter((a) => a.platform === 'instagram');
  const hasAccounts = accounts.length > 0;

  const unassign = async (acc) => {
    const label = acc.platform === 'instagram'
      ? `@${acc.username || acc.name}`
      : acc.name;
    if (!await confirm({
      title: `Remove ${label}?`,
      description: `${client.name} can no longer post to it. You can add it back any time.`,
      confirmLabel: 'Remove',
      variant: 'destructive',
    })) return;
    setBusy(true);
    try {
      await disconnectSocialAccount(acc.id, { clientId: client.id });
      await refetch();
      await queryClient.invalidateQueries({ queryKey: ['workspace-meta-pages'] });
    } catch (err) {
      showToast({ title: 'Could not remove it', description: err.message, variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const unassignAll = async () => {
    if (!await confirm({
      title: 'Remove all pages?',
      description: `Remove all assigned pages from ${client.name}.`,
      confirmLabel: 'Remove all',
      variant: 'destructive',
    })) return;
    setBusy(true);
    try {
      await disconnectAllSocialAccounts({ clientId: client.id });
      await refetch();
      await queryClient.invalidateQueries({ queryKey: ['workspace-meta-pages'] });
    } catch (err) {
      showToast({ title: 'Could not remove the pages', description: err.message, variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const setDefault = async (id) => {
    const account = accounts.find((a) => a.id === id);
    setBusy(true);
    try {
      await setPrimarySocialAccount(id, {
        clientId: client.id,
        linkInstagram: account?.platform === 'facebook',
      });
      await refetch();
    } catch (err) {
      showToast({ title: 'That did not save', description: err.message, variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const label = (account) => (account.platform === 'instagram' ? `@${account.username || account.name}` : account.name);

  return (
    <ClientSection
      title="Facebook and Instagram"
      action={(
        <span className="flex items-center gap-1">
          {hasAccounts ? <Button size="sm" variant="outline" onClick={() => setAssignOpen(true)} disabled={busy}><Plus className="h-4 w-4" aria-hidden /> Add a page</Button> : null}
          {accounts.length > 2 ? (
            <Menu
              align="right"
              label="More for these pages"
              trigger={(props) => <Button {...props} size="icon" variant="ghost" aria-label="More for these pages"><MoreHorizontal className="h-5 w-5" /></Button>}
            >
              {(close) => (
                <>
                  <button type="button" className={menuItemClass} onClick={() => { close(); setPickerOpen(true); }}>Choose the usual pages</button>
                  <button type="button" className={cn(menuItemClass, 'text-rust')} onClick={() => { close(); unassignAll(); }}>Remove all</button>
                </>
              )}
            </Menu>
          ) : null}
        </span>
      )}
    >
      {isError ? <p role="alert" className="text-rust">The pages could not be loaded: {queryError?.message || 'unknown error'}</p> : isLoading ? (
        <div className="h-20 rounded-[14px] bg-neutral-100" aria-label="Loading pages" />
      ) : hasAccounts ? (
        <ul className="divide-y divide-neutral-200">
          {[...fbAccounts, ...igAccounts].map((account) => {
            const siblings = account.platform === 'facebook' ? fbAccounts : igAccounts;
            return (
              <li key={account.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                <SocialPageAvatar platform={account.platform} profilePictureUrl={account.profile_picture_url} />
                <span className="min-w-0 flex-1 basis-32">
                  <span className="block truncate font-semibold">{label(account)}</span>
                  {siblings.length > 1 ? <span className="block text-sm text-neutral-500">{account.is_primary ? 'Picked for new posts' : 'Extra page'}</span> : null}
                </span>
                <span className="flex items-center gap-1">
                  {account.is_primary ? null : <Button variant="outline" size="sm" onClick={() => setDefault(account.id)} disabled={busy}>Pick for new posts</Button>}
                  <Button variant="ghost" size="sm" onClick={() => unassign(account)} disabled={busy}>Remove</Button>
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-md text-neutral-600">Posts need somewhere to go. Pick this client&apos;s page from the ones your Facebook login can reach.</p>
          <Button onClick={() => setAssignOpen(true)}>Add a page</Button>
        </div>
      )}

      <AssignAccountsModal open={assignOpen} onOpenChange={setAssignOpen} clientId={client.id} clientName={client.name} onAssigned={refetch} />
      <AccountPickerModal
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        clientName={client.name}
        clientId={client.id}
        fbAccounts={fbAccounts}
        igAccounts={igAccounts}
        onSaved={refetch}
      />
      {confirmDialog}
    </ClientSection>
  );
}
