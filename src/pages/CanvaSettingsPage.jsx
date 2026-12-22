import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useDocumentMeta } from '@/components/DocumentMeta';
import { PAGE_DESCRIPTIONS } from '@/lib/pageMeta';
import { invokeFunction } from '@/lib/supabaseFunctions';
import { getCanvaConnection, disconnectCanva } from '@/lib/posts';
import { prefetchCanvaDesigns } from '@/lib/canvaDesignsApi';
import { canvaDesignsQueryKey } from '@/lib/canvaDesigns';
import { UpgradeToProBanner } from '@/components/billing/UpgradeToProBanner';
import { getActiveClientId, useClient } from '@/lib/clientContext';
import { useMembership } from '@/lib/membershipContext';
import { showToast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { AppPage, PageBand } from '@/components/shell/AppPage';
import { CanvaDesignWall } from '@/features/integrations/canva/CanvaDesignWall';
import { cn } from '@/lib/utils';

export default function CanvaSettingsPage() {
  useDocumentMeta({ title: 'Canva', description: PAGE_DESCRIPTIONS.canva });
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { activeClient } = useClient();
  const { canUseCanva } = useMembership();
  const clientId = activeClient?.id || getActiveClientId();
  const connected = searchParams.get('connected');
  const error = searchParams.get('error');

  const { data: connection, refetch, isLoading, isFetching } = useQuery({
    queryKey: ['canva-connection', clientId],
    queryFn: getCanvaConnection,
    enabled: !!clientId,
  });

  useEffect(() => {
    if (connected !== 'canva') return;
    queryClient.invalidateQueries({ queryKey: ['canva-connection'] });
    refetch();
  }, [connected, queryClient, refetch]);

  useEffect(() => {
    if (!connection || !clientId) return;
    void prefetchCanvaDesigns(queryClient, clientId);
  }, [connection, clientId, queryClient]);

  const dismissBanner = () => {
    navigate('/app/settings/canva', { replace: true });
  };

  const connectCanva = async () => {
    if (!clientId) {
      showToast({ title: 'Select a client first', variant: 'error' });
      return;
    }
    try {
      const { url } = await invokeFunction('canvaOAuthStart', { clientId });
      window.location.href = url;
    } catch (err) {
      showToast({ title: 'Could not connect Canva', description: err.message, variant: 'error' });
    }
  };

  const disconnect = async () => {
    await disconnectCanva();
    await queryClient.invalidateQueries({ queryKey: ['canva-connection'] });
    queryClient.removeQueries({ queryKey: canvaDesignsQueryKey(clientId) });
    refetch();
  };

  const name = activeClient?.name || 'this client';

  if (!canUseCanva) {
    return (
      <AppPage>
        <PageBand title="Canva" subtitle="Bring designs straight from Canva into your posts." />
        <UpgradeToProBanner feature="Canva import" />
      </AppPage>
    );
  }

  const notice = error
    ? { text: `Canva could not be connected: ${decodeURIComponent(error)}`, bad: true }
    : connected === 'canva' && connection
      ? { text: `Canva is connected for ${name}.` }
      : connected === 'canva' && !isLoading && !isFetching
        ? { text: 'Canva said yes, but the connection was not saved. Please try once more.', bad: true }
        : null;

  return (
    <AppPage>
      <PageBand
        title="Canva"
        subtitle={isLoading ? 'Checking the connection…' : connection
          ? `Connected for ${name}. Pick designs right inside a post.`
          : `Connect ${name} to pick their designs right inside a post.`}
        actions={isLoading ? null : connection ? (
          <Button variant="outline-light" onClick={disconnect}>Disconnect</Button>
        ) : <Button onClick={connectCanva} disabled={!clientId}>Connect Canva</Button>}
      />
      {notice ? (
        <div role="status" className={cn('flex flex-wrap items-center justify-between gap-3 rounded-[20px] px-5 py-3 font-medium', notice.bad ? 'bg-rust-pale text-rust' : 'bg-moss-pale text-moss')}>
          {notice.text}
          <button type="button" className="min-h-10 underline underline-offset-4" onClick={dismissBanner}>Got it</button>
        </div>
      ) : null}
      {connection ? <CanvaDesignWall clientId={clientId} /> : (
        <ol className="grid gap-px overflow-hidden rounded-[20px] border border-neutral-200 bg-neutral-200 md:grid-cols-3">
          {['Connect the Canva account that holds this client\'s designs.', 'In a post, choose Add from Canva and pick a design.', 'It lands in the post at full size. Swap it any time.'].map((step, i) => (
            <li key={step} className="bg-white p-5 md:p-6">
              <span className="font-mono text-sm text-neutral-500">{i + 1}</span>
              <p className="mt-2 text-[15px] font-medium">{step}</p>
            </li>
          ))}
        </ol>
      )}
    </AppPage>
  );
}
