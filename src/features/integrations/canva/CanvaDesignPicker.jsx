import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { clearModalLocks } from '@/lib/clearModalLocks';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CanvaIcon } from '@/components/icons/CanvaIcon';
import { getCanvaConnection } from '@/lib/posts';
import { useClient } from '@/lib/clientContext';
import { MAX_CAROUSEL_ITEMS } from '@/features/posts/previews/mediaUtils';
import { Button } from '@/components/ui/button';
import { IconTooltip } from '@/components/ui/IconTooltip';
import { DialogRoot, DialogTrigger, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { CanvaImportStep } from './CanvaImportStep';
import {
  CANVA_DESIGNS_STALE_MS,
  canvaDesignsQueryKey,
  mergeCanvaDesignPages,
} from '@/lib/canvaDesigns';
import { listCanvaDesigns } from '@/lib/canvaDesignsApi';

export function CanvaDesignPicker({ onSelect, disabled, iconOnly = false, mediaCount = 0, postId = null }) {
  const { activeClient } = useClient();
  const clientId = activeClient?.id;
  // What this client's designs are called, set on the client's page.
  const homeSearch = activeClient?.settings?.canva_search || '';
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState('browse');
  const [search, setSearch] = useState(homeSearch);
  const [selectedDesign, setSelectedDesign] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [importNotice, setImportNotice] = useState('');

  const remainingSlots = Math.max(0, MAX_CAROUSEL_ITEMS - mediaCount);

  const { data: connection } = useQuery({
    queryKey: ['canva-connection', clientId],
    queryFn: getCanvaConnection,
    enabled: !!clientId,
  });

  const { data, isLoading, isFetching } = useQuery({
    queryKey: canvaDesignsQueryKey(clientId),
    queryFn: () => listCanvaDesigns({ clientId }),
    enabled: !!connection && !!clientId,
    staleTime: CANVA_DESIGNS_STALE_MS,
  });

  const designs = (data?.designs || []).filter((d) =>
    !search || d.title?.toLowerCase().includes(search.toLowerCase())
  );
  const continuation = data?.continuation || null;
  const showInitialLoading = isLoading && !designs.length;

  const resetState = () => {
    setStep('browse');
    setSelectedDesign(null);
    setSearch(homeSearch);
    setImportNotice('');
  };

  const location = useLocation();

  const handleOpenChange = (next) => {
    setOpen(next);
    if (!next) {
      resetState();
      clearModalLocks();
    }
  };

  useEffect(() => () => {
    setOpen(false);
    clearModalLocks();
  }, []);

  useEffect(() => {
    setOpen(false);
    resetState();
    clearModalLocks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, homeSearch]);

  const loadMore = async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    try {
      const result = continuation
        ? await listCanvaDesigns({ clientId, continuation })
        : await listCanvaDesigns({ clientId, fresh: true });
      queryClient.setQueryData(canvaDesignsQueryKey(clientId), (current) => (
        continuation ? mergeCanvaDesignPages(current, result) : result
      ));
    } catch (err) {
      setImportNotice(err.message);
    } finally {
      setLoadingMore(false);
    }
  };

  const handleRefresh = async () => {
    try {
      await queryClient.fetchQuery({
        queryKey: canvaDesignsQueryKey(clientId),
        queryFn: () => listCanvaDesigns({ clientId, fresh: true }),
      });
    } catch (err) {
      setImportNotice(err.message);
    }
  };

  const handleContinue = () => {
    if (!selectedDesign) return;
    setStep('import');
    setImportNotice('');
  };

  const handleImport = (items) => {
    items.forEach((item) => {
      onSelect({
        canvaDesignId: item.canvaDesignId,
        publicUrl: item.publicUrl,
        storagePath: item.storagePath,
        mimeType: item.mimeType,
      });
    });
    setOpen(false);
    resetState();
  };

  if (!connection) {
    return (
      <IconTooltip
        title="Connect Canva"
        description="Connect Canva for this client to pick their designs"
      >
        <Button
          type="button"
          variant={iconOnly ? 'ghost' : 'outline'}
          size={iconOnly ? 'icon' : 'default'}
          disabled={disabled}
          asChild
          className={cn(iconOnly && 'h-9 w-9 shrink-0')}
        >
          <Link to={clientId ? `/app/clients/${clientId}` : '/app/clients'} aria-label="Connect Canva">
            {iconOnly ? <CanvaIcon className="h-4 w-4" /> : 'Connect Canva'}
          </Link>
        </Button>
      </IconTooltip>
    );
  }

  return (
    <DialogRoot open={open} onOpenChange={handleOpenChange}>
      <IconTooltip title="Add from Canva" description="Browse and attach Canva designs">
        <DialogTrigger asChild>
          <Button
            type="button"
            variant={iconOnly ? 'ghost' : 'outline'}
            size={iconOnly ? 'icon' : 'default'}
            disabled={disabled || remainingSlots === 0}
            aria-label="Add from Canva"
            className={cn(iconOnly && 'h-9 w-9 shrink-0')}
          >
            {iconOnly ? <CanvaIcon className="h-4 w-4" /> : 'Add from Canva'}
          </Button>
        </DialogTrigger>
      </IconTooltip>
      {open ? (
      <DialogContent className="flex max-h-[88vh] w-[calc(100vw-2rem)] max-w-full flex-col overflow-hidden p-4 sm:max-w-5xl sm:p-6 md:mx-4">
        <DialogHeader>
          <DialogTitle>
            {step === 'browse' ? 'Pick a design' : 'Add the design'}
          </DialogTitle>
        </DialogHeader>

        {importNotice && step === 'browse' && (
          <p role="alert" className="rounded-[14px] bg-rust-pale px-4 py-3 text-rust">{importNotice}</p>
        )}

        {step === 'browse' ? (
          <div className="flex min-h-0 flex-1 flex-col gap-4">
            <Input
              aria-label="Search designs"
              placeholder="Search by name"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="min-h-0 flex-1 overflow-y-auto">
              {showInitialLoading ? (
                <p className="text-neutral-600">Loading designs…</p>
              ) : (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                  {designs.map((design) => {
                    const selected = selectedDesign?.id === design.id;
                    return (
                      <button
                        key={design.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setSelectedDesign(design)}
                        className={cn(
                          'rounded-[16px] border border-neutral-200 p-2 text-left transition-colors hover:border-ink',
                          selected && 'border-ink ring-2 ring-honey'
                        )}
                      >
                        {design.thumbnailUrl ? (
                          <img
                            src={design.thumbnailUrl}
                            alt={design.title}
                            loading="lazy"
                            decoding="async"
                            className="mb-2 aspect-[4/5] w-full rounded-[10px] object-cover"
                          />
                        ) : (
                          <div className="mb-2 flex aspect-[4/5] items-center justify-center rounded-[10px] bg-neutral-100 text-sm">
                            No preview
                          </div>
                        )}
                        <p className="truncate text-sm font-medium">{design.title}</p>
                      </button>
                    );
                  })}
                </div>
              )}
              {!showInitialLoading && !designs.length && (
                <div className="flex flex-wrap items-center gap-3">
                  <p className="text-neutral-600">{search ? `No design here has "${search}" in its name.` : 'No designs in this Canva account yet.'}</p>
                  {search ? <Button type="button" size="sm" variant="outline" onClick={() => setSearch('')}>Show all designs</Button> : null}
                </div>
              )}
            </div>
            <div className="flex items-center justify-between border-t pt-4">
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={handleRefresh} disabled={isFetching}>
                  {isFetching && designs.length ? 'Refreshing…' : 'Refresh'}
                </Button>
                {(continuation) && (
                  <Button variant="ghost" size="sm" onClick={loadMore} disabled={loadingMore}>
                    {loadingMore ? 'Loading…' : 'Load more'}
                  </Button>
                )}
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="button" onClick={handleContinue} disabled={!selectedDesign}>
                  Continue
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <CanvaImportStep
            design={selectedDesign}
            clientId={clientId}
            postId={postId}
            remainingSlots={remainingSlots}
            onBack={() => setStep('browse')}
            onImport={handleImport}
          />
        )}
      </DialogContent>
      ) : null}
    </DialogRoot>
  );
}
