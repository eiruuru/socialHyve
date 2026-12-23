import { useState } from 'react';
import { format } from 'date-fns';
import { useQuery } from '@tanstack/react-query';
import { MoreHorizontal } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { SocialPageAvatar } from '@/components/brand/SocialPageAvatar';
import { Menu, menuItemClass } from '@/components/shell/Menu';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useMembership } from '@/lib/membershipContext';
import {
  disconnectMetaSession,
  getPageAssignmentClientName,
  listWorkspaceMetaPages,
  listWorkspaceMetaSessions,
} from '@/lib/metaAccounts';
import { invokeFunction } from '@/lib/supabaseFunctions';
import { showToast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { BusinessConnect } from './BusinessConnect';
import { PersonalLogin } from './PersonalLogin';

const DAY = 24 * 60 * 60 * 1000;
const RENEW_WITHIN_DAYS = 14;

/** How a connection is doing, in one line. */
function describe({ session, pages }) {
  const business = session.kind === 'business';
  if (session.connection_status === 'needs_reconnect' && pages.length) {
    return { urgent: true, text: business ? 'Meta Business stopped accepting this connection. Connect it again with a new token.' : 'Facebook ended this login. Planned posts wait until you log in again.' };
  }
  if (!pages.length) return { text: business ? 'No pages yet. Assign them in Meta Business, then read the pages again.' : 'Not used any more. You can disconnect it.' };
  if (!session.token_expires_at) return { text: business ? 'Business portfolio. It keeps working, nobody has to log in.' : 'Connected.' };
  const until = format(new Date(session.token_expires_at), 'd MMMM yyyy');
  if (business) return { text: `Business portfolio. We renew it for you, next before ${until}.` };
  const soon = Date.parse(session.token_expires_at) - Date.now() <= RENEW_WITHIN_DAYS * DAY;
  return { urgent: soon, text: `Personal login. It runs out on ${until}.` };
}

function PageRow({ page }) {
  const client = getPageAssignmentClientName(page);
  return (
    <li className="flex items-center gap-3 py-3">
      <SocialPageAvatar platform={page.platform} profilePictureUrl={page.profile_picture_url} size="md" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{page.platform === 'instagram' ? `@${page.username || page.name}` : page.name}</p>
        <p className="text-sm text-neutral-600">{page.platform === 'instagram' ? 'Instagram' : 'Facebook page'}</p>
      </div>
      {client ? <p className="max-w-[45%] truncate text-sm text-neutral-700">{client}</p> : (
        <Link to="/app/clients" className="inline-flex min-h-11 items-center text-sm font-semibold text-honey-dark underline underline-offset-4">Give it to a client</Link>
      )}
    </li>
  );
}

export function MetaConnectionPanel() {
  const { isOwnerOrAdmin } = useMembership();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { confirm, dialog } = useConfirm();
  const [busy, setBusy] = useState(false);
  const error = searchParams.get('error');

  const sessionsQuery = useQuery({ queryKey: ['workspace-meta-sessions'], queryFn: listWorkspaceMetaSessions, enabled: isOwnerOrAdmin });
  const pagesQuery = useQuery({ queryKey: ['workspace-meta-pages'], queryFn: () => listWorkspaceMetaPages(), enabled: isOwnerOrAdmin });
  const reload = () => Promise.all([sessionsQuery.refetch(), pagesQuery.refetch()]);

  const run = async (work, failed) => {
    setBusy(true);
    try {
      await work();
    } catch (err) {
      showToast({ title: failed, description: err.message, variant: 'error' });
    }
    setBusy(false);
  };
  const login = () => run(async () => {
    const { url } = await invokeFunction('metaOAuthStart', {});
    window.location.href = url;
  }, 'Could not open Facebook');
  const readAgain = (session) => run(async () => {
    const { accounts } = await invokeFunction('metaConnectBusiness', { sessionId: session.id });
    await reload();
    showToast({ title: `${accounts} pages and accounts are up to date`, variant: 'success' });
  }, 'Could not read the pages');
  const disconnect = async ({ session, pages }) => {
    const ok = await confirm({
      title: `Disconnect ${session.meta_user_name}?`,
      description: pages.length
        ? `Its ${pages.length} pages and accounts are taken off your clients, and planned posts for them will not go out.`
        : 'No page uses it any more, so nothing else changes.',
      confirmLabel: 'Disconnect',
      variant: 'destructive',
    });
    if (ok) await run(async () => { await disconnectMetaSession(session.id); await reload(); }, 'Could not disconnect');
  };

  if (!isOwnerOrAdmin) return <p className="text-neutral-600">Only the owner and admins can connect Facebook.</p>;
  if (sessionsQuery.isLoading || pagesQuery.isLoading) return <div className="h-64 rounded-[20px] bg-neutral-100" aria-label="Loading Facebook connections" />;

  const connections = (sessionsQuery.data || [])
    .map((session) => ({ session, pages: (pagesQuery.data || []).filter((page) => page.meta_session_id === session.id) }))
    .sort((a, b) => b.pages.length - a.pages.length);
  const allOnBusiness = connections.some(({ session, pages }) => session.kind === 'business' && pages.length)
    && connections.every(({ session, pages }) => session.kind === 'business' || !pages.length);

  return (
    <div className="space-y-6">
      {error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] bg-rust-pale p-5 text-rust">
          <p className="min-w-0 break-words">Facebook did not connect: {error}</p>
          <Button variant="outline" onClick={login} disabled={busy}>Try again</Button>
        </div>
      ) : null}
      {searchParams.get('connected') === 'meta' ? (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] bg-moss-pale p-5 text-moss">
          <p>Facebook is connected. Your pages are below.</p>
          <Button variant="outline" size="sm" onClick={() => navigate('/app/settings/account?tab=meta', { replace: true })}>Got it</Button>
        </div>
      ) : null}

      {connections.map((connection) => {
        const { session, pages } = connection;
        const status = describe(connection);
        const business = session.kind === 'business';
        return (
          <section key={session.id} aria-label={session.meta_user_name} className="rounded-[20px] border border-neutral-200 bg-white p-5 md:p-6">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-display text-xl font-semibold">{session.meta_user_name}</h2>
                <p className={cn('mt-0.5', status.urgent ? 'font-semibold text-rust' : 'text-neutral-600')}>{status.text}</p>
              </div>
              {status.urgent && !business ? <Button className="hidden sm:inline-flex" onClick={login} disabled={busy}>Log in again</Button> : null}
              <Menu
                align="right"
                label={`More for ${session.meta_user_name}`}
                trigger={(props) => <Button {...props} variant="ghost" size="icon" disabled={busy} aria-label={`More for ${session.meta_user_name}`}><MoreHorizontal className="h-5 w-5" /></Button>}
              >
                {(close) => (
                  <>
                    <button type="button" className={menuItemClass} onClick={() => { close(); if (business) readAgain(session); else login(); }}>
                      {business ? 'Read the pages again' : 'Log in again'}
                    </button>
                    <button type="button" className={cn(menuItemClass, 'text-rust')} onClick={() => { close(); disconnect(connection); }}>Disconnect</button>
                  </>
                )}
              </Menu>
            </div>
            {status.urgent && !business ? <Button className="mt-4 w-full sm:hidden" onClick={login} disabled={busy}>Log in again</Button> : null}
            {pages.length ? (
              <ul className="mt-4 divide-y divide-neutral-200 border-t border-neutral-200 md:grid md:grid-cols-2 md:gap-x-10 md:divide-y-0">
                {pages.map((page) => <PageRow key={page.id} page={page} />)}
              </ul>
            ) : null}
          </section>
        );
      })}

      {allOnBusiness ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-neutral-200 p-5">
          <p className="max-w-prose text-neutral-700">A page that is not in your portfolio? Log in with the Facebook account that manages it.</p>
          <Button variant="outline" onClick={login} disabled={busy}>Log in with Facebook</Button>
        </div>
      ) : (
        <>
          <PersonalLogin onLogin={login} busy={busy} />
          <BusinessConnect onConnected={reload} />
        </>
      )}
      {dialog}
    </div>
  );
}
