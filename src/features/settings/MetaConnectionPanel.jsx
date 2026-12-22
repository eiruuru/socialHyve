import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { invokeFunction } from '@/lib/supabaseFunctions';
import {
  disconnectMetaSession,
  getPageAssignmentClientName,
  listWorkspaceMetaPages,
  listWorkspaceMetaSessions,
} from '@/lib/metaAccounts';
import { useMembership } from '@/lib/membershipContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PlatformChip } from '@/components/brand/PlatformChip';
import { SocialPageAvatar } from '@/components/brand/SocialPageAvatar';
import { RefreshCw, Unplug } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { IconTooltip } from '@/components/ui/IconTooltip';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { showToast } from '@/lib/toast';
import { sessionsNeedInteractionsReconnect } from '@/lib/metaScopes';

const RENEW_WITHIN_DAYS = 14;

function daysUntil(iso) {
  if (!iso) return null;
  const ms = Date.parse(iso) - Date.now();
  return Number.isNaN(ms) ? null : Math.max(0, Math.ceil(ms / (24 * 60 * 60 * 1000)));
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function MetaConnectionPanel() {
  const { isOwnerOrAdmin } = useMembership();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { confirm, dialog: confirmDialog } = useConfirm();
  const connected = searchParams.get('connected');
  const error = searchParams.get('error');
  const [busy, setBusy] = useState(false);

  const { data: sessions = [], refetch: refetchSessions, isLoading: sessionsLoading } = useQuery({
    queryKey: ['workspace-meta-sessions'],
    queryFn: listWorkspaceMetaSessions,
    enabled: isOwnerOrAdmin,
  });

  const { data: pages = [], refetch: refetchPages, isLoading: pagesLoading } = useQuery({
    queryKey: ['workspace-meta-pages'],
    queryFn: () => listWorkspaceMetaPages(),
    enabled: isOwnerOrAdmin,
    refetchOnWindowFocus: true,
  });

  const clearParams = () => navigate('/app/settings/account?tab=meta', { replace: true });

  const startMetaOAuth = async () => {
    setBusy(true);
    try {
      const { url } = await invokeFunction('metaOAuthStart', {});
      window.location.href = url;
    } catch (err) {
      showToast({ title: 'Connection failed', description: err.message, variant: 'error' });
      setBusy(false);
    }
  };

  const disconnectSession = async (session) => {
    if (!await confirm({
      title: `Disconnect ${session.meta_user_name}?`,
      description: 'This removes all pages imported from this Facebook account and unassigns them from every client.',
      confirmLabel: 'Disconnect',
      variant: 'destructive',
    })) return;

    setBusy(true);
    try {
      await disconnectMetaSession(session.id);
      await refetchSessions();
      await refetchPages();
    } catch (err) {
      showToast({ title: 'Could not disconnect', description: err.message, variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  if (!isOwnerOrAdmin) {
    return (
      <p className="text-muted-foreground">
        Only organization owners and admins can manage Meta accounts.
      </p>
    );
  }

  const pagesBySession = sessions.map((session) => ({
    session,
    pages: pages.filter((page) => page.meta_session_id === session.id),
  }));
  const needsInteractionsReconnect = sessionsNeedInteractionsReconnect(sessions);
  const renewSoon = sessions.filter((session) => {
    if (session.connection_status === 'needs_reconnect') return false;
    const days = daysUntil(session.token_expires_at);
    return days != null && days <= RENEW_WITHIN_DAYS;
  });
  const needsMetaReconnect = sessions.some((session) => session.connection_status === 'needs_reconnect');

  return (
    <div className="min-w-0 space-y-6 overflow-x-hidden">
      <p className="text-muted-foreground">
        Connect Facebook accounts at the organization level, then assign pages to each client under{' '}
        <Link to="/app/settings/accounts" className="underline">Social Links</Link>.
      </p>

      {needsMetaReconnect && (
        <div className="rounded-hyve-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-medium">Reconnect Meta to keep posts publishing</p>
          <p className="mt-1">
            A Facebook login expired, so scheduled posts are waiting. Reconnect that account to publish them.
          </p>
          <div className="mt-3">
            <Button size="sm" onClick={() => startMetaOAuth()} disabled={busy}>
              Reconnect Facebook
            </Button>
          </div>
        </div>
      )}

      {renewSoon.length > 0 && (
        <div className="rounded-hyve-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-medium">Renew your Facebook connection</p>
          <p className="mt-1">
            {renewSoon.map((session) => `${session.meta_user_name} (until ${formatDate(session.token_expires_at)})`).join(', ')}.
            {' '}Facebook asks you to sign in again every 90 days. Your pages, clients and posts stay as they are.
          </p>
          <div className="mt-3">
            <Button size="sm" onClick={() => startMetaOAuth()} disabled={busy}>
              Renew now
            </Button>
          </div>
        </div>
      )}

      {needsInteractionsReconnect && (
        <div className="rounded-hyve-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-medium">Reconnect Meta for Interactions</p>
          <p className="mt-1">
            Comments and DMs require updated Facebook permissions. Reconnect each account below so
            socialHyve can sync your inbox.
          </p>
          <div className="mt-3">
            <Button size="sm" onClick={() => startMetaOAuth()} disabled={busy}>
              Reconnect with new permissions
            </Button>
          </div>
        </div>
      )}

      {connected === 'meta' && (
        <div className="rounded-hyve-md bg-moss-pale p-4 text-sm text-status-published">
          Meta connected. Assign pages to clients in{' '}
          <Link to="/app/settings/accounts" className="underline">Social Links</Link>.
          <button type="button" className="ml-2 underline" onClick={clearParams}>Dismiss</button>
        </div>
      )}

      {error && (
        <div className="rounded-md bg-red-50 p-4 text-sm text-red-700">
          <p className="break-words">Connection error: {decodeURIComponent(error)}</p>
          <div className="mt-2">
            <Button size="sm" variant="outline" onClick={() => startMetaOAuth()} disabled={busy}>
              Try again
            </Button>
          </div>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Facebook accounts</CardTitle>
          <CardDescription>
            Add each Facebook login you use to manage client pages. Reconnecting one account does not affect the others.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Button className="w-full sm:w-auto" onClick={() => startMetaOAuth()} disabled={busy}>
              Connect Facebook account
            </Button>
            {sessions.length > 0 && (
              <Button variant="outline" className="w-full sm:w-auto" onClick={() => startMetaOAuth()} disabled={busy}>
                Reconnect latest account
              </Button>
            )}
          </div>

          {sessionsLoading ? (
            <p className="text-sm text-muted-foreground">Loading connected accounts...</p>
          ) : sessions.length === 0 ? (
            <p className="text-sm text-muted-foreground">No Facebook accounts connected yet.</p>
          ) : (
            <div className="space-y-3">
              {sessions.map((session) => (
                <div key={session.id} className="flex items-center justify-between gap-3 rounded-md border p-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{session.meta_user_name}</p>
                    {session.connection_status === 'needs_reconnect' ? (
                      <>
                        <p className="text-xs font-medium text-amber-800">Reconnect required</p>
                        {session.last_refresh_error && (
                          <p className="break-words text-xs text-amber-800">{session.last_refresh_error}</p>
                        )}
                      </>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        {session.token_expires_at
                          ? `Connected until ${formatDate(session.token_expires_at)}`
                          : `Connected ${formatDate(session.updated_at)}`}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1 sm:gap-2">
                    <IconTooltip title="Reconnect" description="Refresh this Facebook account connection">
                      <Button
                        variant="outline"
                        size="icon"
                        className="sm:hidden"
                        onClick={() => startMetaOAuth()}
                        disabled={busy}
                        aria-label="Reconnect"
                      >
                        <RefreshCw className="h-4 w-4" />
                      </Button>
                    </IconTooltip>
                    <Button
                      variant="outline"
                      size="sm"
                      className="hidden sm:inline-flex"
                      onClick={() => startMetaOAuth()}
                      disabled={busy}
                    >
                      Reconnect
                    </Button>
                    <IconTooltip title="Disconnect" description="Remove this Facebook account and unassign its pages">
                      <Button
                        variant="outline"
                        size="icon"
                        className="text-red-700 hover:bg-red-50 sm:hidden"
                        onClick={() => disconnectSession(session)}
                        disabled={busy}
                        aria-label="Disconnect"
                      >
                        <Unplug className="h-4 w-4" />
                      </Button>
                    </IconTooltip>
                    <Button
                      variant="outline"
                      size="sm"
                      className="hidden text-red-700 hover:bg-red-50 sm:inline-flex"
                      onClick={() => disconnectSession(session)}
                      disabled={busy}
                    >
                      Disconnect
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Imported pages</CardTitle>
          <CardDescription>
            All Facebook Pages and Instagram accounts available to assign to clients.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {pagesLoading ? (
            <p className="text-sm text-muted-foreground">Loading pages...</p>
          ) : pages.length === 0 ? (
            <p className="text-sm text-muted-foreground">Connect a Facebook account to import pages.</p>
          ) : (
            <div className="space-y-6">
              {pagesBySession.map(({ session, pages: sessionPages }) => (
                <div key={session.id} className="space-y-2">
                  <p className="truncate text-sm font-medium text-muted-foreground">{session.meta_user_name}</p>
                  <div className="space-y-2">
                    {sessionPages.map((page) => {
                      const clientName = getPageAssignmentClientName(page);
                      const label = page.platform === 'instagram'
                        ? `@${page.username || page.name}`
                        : page.name;
                      return (
                        <div key={page.id} className="flex gap-3 rounded-md border p-3">
                          <SocialPageAvatar
                            platform={page.platform}
                            profilePictureUrl={page.profile_picture_url}
                          />
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <PlatformChip platform={page.platform} className="w-fit" />
                            <p className="truncate font-medium">{label}</p>
                            {clientName ? (
                              <Badge variant="secondary" className="max-w-full truncate">
                                Assigned to {clientName}
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="w-fit">Unassigned</Badge>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {confirmDialog}
    </div>
  );
}
