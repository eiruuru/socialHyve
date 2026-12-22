import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { UpgradeToProBanner } from '@/components/billing/UpgradeToProBanner';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { Input } from '@/components/ui/input';
import { CanvaDesignWall } from '@/features/integrations/canva/CanvaDesignWall';
import { canvaDesignsQueryKey } from '@/lib/canvaDesigns';
import { useMembership } from '@/lib/membershipContext';
import { disconnectCanva, getCanvaConnection } from '@/lib/posts';
import { invokeFunction } from '@/lib/supabaseFunctions';
import { showToast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { ClientSection } from './ClientSection';

/** This client's Canva login, and which of the designs in it are theirs. */
export function ClientCanva({ client, canEdit, onSaveSettings }) {
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { canUseCanva } = useMembership();
  const { confirm, dialog } = useConfirm();
  const saved = client.settings?.canva_search || '';
  const [search, setSearch] = useState(saved);
  const connected = params.get('connected') === 'canva';
  const error = params.get('error');

  const { data: connection, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['canva-connection', client.id],
    queryFn: () => getCanvaConnection(),
    enabled: canUseCanva,
  });
  // Coming back from Canva: look again, the connection was just made.
  useEffect(() => {
    if (connected) refetch();
  }, [connected, refetch]);

  if (!canUseCanva) {
    return <ClientSection title="Canva"><UpgradeToProBanner feature="Canva import" /></ClientSection>;
  }

  const connect = async () => {
    try {
      const { url } = await invokeFunction('canvaOAuthStart', { clientId: client.id });
      window.location.href = url;
    } catch (err) {
      showToast({ title: 'Could not connect Canva', description: err.message, variant: 'error' });
    }
  };
  const disconnect = async () => {
    const ok = await confirm({
      title: 'Disconnect Canva?',
      description: `Pictures already in posts stay. You can connect ${client.name} again any time.`,
      confirmLabel: 'Disconnect',
      variant: 'destructive',
    });
    if (!ok) return;
    try {
      await disconnectCanva();
      queryClient.removeQueries({ queryKey: canvaDesignsQueryKey(client.id) });
      await refetch();
    } catch (err) {
      showToast({ title: 'Could not disconnect', description: err.message, variant: 'error' });
    }
  };

  const notice = error
    ? { text: `Canva could not be connected: ${error}`, bad: true }
    : connected && connection ? { text: 'Canva is connected.' }
      : connected && !isLoading && !isFetching ? { text: 'Canva said yes, but the connection was not saved. Please try once more.', bad: true } : null;

  return (
    <ClientSection
      title="Canva"
      action={connection ? <Button size="sm" variant="ghost" onClick={disconnect}>Disconnect</Button> : null}
    >
      {notice ? (
        <div role="status" className={cn('mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[14px] px-4 py-2 font-medium', notice.bad ? 'bg-rust-pale text-rust' : 'bg-moss-pale text-moss')}>
          {notice.text}
          <button type="button" className="min-h-10 underline underline-offset-4" onClick={() => setParams({}, { replace: true })}>Got it</button>
        </div>
      ) : null}
      {isLoading ? <div className="h-20 rounded-[14px] bg-neutral-100" aria-label="Checking Canva" /> : connection ? (
        <div className="space-y-5">
          <CanvaDesignWall clientId={client.id} search={saved} />
          {canEdit ? (
            <form
              className="max-w-md"
              onSubmit={(event) => {
                event.preventDefault();
                onSaveSettings({ canva_search: search.trim() });
              }}
            >
              <label htmlFor="canva-search" className="mb-1.5 block text-sm font-semibold">Show designs with this in the name</label>
              <div className="flex gap-2">
                <Input id="canva-search" maxLength={60} value={search} onChange={(event) => setSearch(event.target.value)} placeholder={client.name} />
                <Button type="submit" variant="dark" disabled={search.trim() === saved}>Save</Button>
              </div>
              <p className="mt-1.5 text-sm text-neutral-500">Handy when one Canva account holds designs for several clients. Leave it empty to see everything.</p>
            </form>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-md text-neutral-600">Connect the Canva account that holds {client.name}&apos;s designs, then pick them right inside a post.</p>
          <Button onClick={connect}>Connect Canva</Button>
        </div>
      )}
      {dialog}
    </ClientSection>
  );
}
