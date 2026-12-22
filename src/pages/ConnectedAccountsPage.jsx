import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useDocumentMeta } from '@/components/DocumentMeta';
import { PAGE_DESCRIPTIONS } from '@/lib/pageMeta';
import {
  listSocialAccounts,
  disconnectSocialAccount,
  disconnectAllSocialAccounts,
  setPrimarySocialAccount,
} from '@/lib/posts';
import { useClient } from '@/lib/clientContext';
import { Button } from '@/components/ui/button';
import { SocialPageAvatar } from '@/components/brand/SocialPageAvatar';
import { MoreHorizontal, Plus } from 'lucide-react';
import { EmptyHiveState } from '@/components/EmptyHiveState';
import { AppPage, PageBand } from '@/components/shell/AppPage';
import { Menu, menuItemClass } from '@/components/shell/Menu';
import { cn } from '@/lib/utils';
import { AccountPickerModal } from '@/features/settings/AccountPickerModal';
import { AssignAccountsModal } from '@/features/settings/AssignAccountsModal';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { showToast } from '@/lib/toast';

export default function ConnectedAccountsPage() {
  useDocumentMeta({ title: 'Pages', description: PAGE_DESCRIPTIONS.socialLinks });
  const { activeClient } = useClient();
  const queryClient = useQueryClient();
  const { confirm, dialog: confirmDialog } = useConfirm();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const { data: accounts = [], refetch, isLoading, isError, error: queryError } = useQuery({
    queryKey: ['social-accounts', activeClient?.id],
    queryFn: () => listSocialAccounts({ clientId: activeClient.id }),
    enabled: !!activeClient?.id,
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
      description: `${activeClient?.name || 'This client'} can no longer post to it. You can add it back any time.`,
      confirmLabel: 'Remove',
      variant: 'destructive',
    })) return;
    setBusy(true);
    try {
      await disconnectSocialAccount(acc.id, { clientId: activeClient.id });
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
      description: `Remove all assigned pages from ${activeClient?.name || 'this client'}.`,
      confirmLabel: 'Remove all',
      variant: 'destructive',
    })) return;
    setBusy(true);
    try {
      await disconnectAllSocialAccounts({ clientId: activeClient.id });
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
        clientId: activeClient.id,
        linkInstagram: account?.platform === 'facebook',
      });
      await refetch();
    } catch (err) {
      showToast({ title: 'That did not save', description: err.message, variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const groups = [['facebook', 'Facebook pages', fbAccounts], ['instagram', 'Instagram accounts', igAccounts]];
  const name = activeClient?.name || 'this client';

  return (
    <AppPage>
      <PageBand
        title="Pages"
        subtitle={`Where ${name} posts. The usual one is picked for every new post.`}
        actions={(
          <>
            <Button onClick={() => setAssignOpen(true)} disabled={busy || !activeClient?.id}><Plus className="h-4 w-4" aria-hidden /> Add a page</Button>
            {hasAccounts ? (
              <Menu
                align="right"
                label="More for these pages"
                trigger={(props) => <Button {...props} size="icon" variant="outline-light" aria-label="More for these pages"><MoreHorizontal className="h-5 w-5" /></Button>}
              >
                {(close) => (
                  <>
                    <button type="button" className={menuItemClass} onClick={() => { close(); setPickerOpen(true); }}>Choose the usual pages</button>
                    <button type="button" className={cn(menuItemClass, 'text-rust')} onClick={() => { close(); unassignAll(); }}>Remove all from {name}</button>
                  </>
                )}
              </Menu>
            ) : null}
          </>
        )}
      />

      {isError ? <p role="alert" className="rounded-[20px] bg-rust-pale px-5 py-4 text-rust">The pages could not be loaded: {queryError?.message || 'unknown error'}</p> : null}

      {isLoading ? <div className="h-40 rounded-[20px] bg-neutral-100" aria-label="Loading pages" /> : hasAccounts ? (
        <div className="grid items-start gap-5 lg:grid-cols-2">
          {groups.map(([platform, title, list]) => (
            <section key={platform}>
              <h2 className="mb-3 font-display text-xl font-semibold">{title}</h2>
              {list.length ? (
                <ul className="divide-y divide-neutral-200 rounded-[20px] border border-neutral-200 bg-white">
                  {list.map((account) => (
                    <li key={account.id} className="flex flex-wrap items-center gap-3 p-4">
                      <SocialPageAvatar platform={platform} profilePictureUrl={account.profile_picture_url} />
                      <span className="min-w-0 flex-1 basis-32">
                        <span className="block truncate font-semibold">{platform === 'instagram' ? `@${account.username || account.name}` : account.name}</span>
                        <span className="block text-sm text-neutral-500">{account.is_primary ? 'Usual page' : 'Extra page'}</span>
                      </span>
                      <span className="flex items-center gap-1">
                        {account.is_primary ? null : <Button variant="outline" size="sm" onClick={() => setDefault(account.id)} disabled={busy}>Make usual</Button>}
                        <Button variant="ghost" size="sm" onClick={() => unassign(account)} disabled={busy}>Remove</Button>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : <p className="rounded-[20px] border border-dashed border-neutral-300 px-5 py-8 text-center text-neutral-500">None yet.</p>}
            </section>
          ))}
        </div>
      ) : !isError ? (
        <EmptyHiveState
          title={`${name} has no pages yet`}
          description="Add one from the pages your Facebook login can reach."
          action={<Button onClick={() => setAssignOpen(true)} disabled={!activeClient?.id}>Add a page</Button>}
        />
      ) : null}

      <p className="text-sm text-neutral-500">
        Is a page missing from the list? <Link to="/app/settings/account?tab=meta" className="font-semibold text-honey-dark underline underline-offset-4">Check the Facebook login</Link>
      </p>

      <AssignAccountsModal
        open={assignOpen}
        onOpenChange={setAssignOpen}
        clientId={activeClient?.id}
        clientName={activeClient?.name}
        onAssigned={refetch}
      />

      <AccountPickerModal
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        clientName={activeClient?.name}
        clientId={activeClient?.id}
        fbAccounts={fbAccounts}
        igAccounts={igAccounts}
        onSaved={refetch}
      />
      {confirmDialog}
    </AppPage>
  );
}
