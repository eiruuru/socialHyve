import { Building2, Check, ChevronDown, Layers } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { ALL_CLIENTS_PAGE, useSwitchClient } from '@/app/useSwitchClient';
import { useClient } from '@/lib/clientContext';
import { HexAvatar } from '@/components/brand/HexAvatar';
import { Menu, menuItemClass } from '@/components/shell/Menu';
import { useMembership } from '@/lib/membershipContext';
import { cn } from '@/lib/utils';

function AllMark({ size }) {
  return (
    <span className="flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <Layers className="h-5 w-5" aria-hidden />
    </span>
  );
}

export function HeaderClientSwitcher({ className }) {
  const switchClient = useSwitchClient();
  const { pathname } = useLocation();
  const { isClientOnly } = useMembership();
  const { clients, activeClient, showAll, loading } = useClient();

  if (loading) {
    return <div className={cn('h-11 w-40 rounded-full bg-neutral-100', className)} aria-hidden />;
  }
  if (!clients.length) return null;

  const canShowAll = clients.length > 1 && ALL_CLIENTS_PAGE.test(pathname);
  const allShown = canShowAll && showAll;
  const activeName = allShown ? 'All clients' : activeClient?.name || 'Pick a client';

  return (
    <Menu
      className={cn('min-w-0', className)}
      label="Switch client"
      trigger={(props) => (
        <button
          {...props}
          aria-label={`Working on ${activeName}. Switch client.`}
          className="flex h-11 max-w-full items-center gap-2 rounded-full border border-neutral-200 bg-white pl-1.5 pr-3 text-sm font-semibold transition-colors hover:border-ink"
        >
          {allShown ? <AllMark size={30} /> : <HexAvatar name={activeName} size={30} />}
          <span className="truncate">{activeName}</span>
          <ChevronDown className="h-4 w-4 shrink-0 text-neutral-500" aria-hidden />
        </button>
      )}
    >
      {(close) => (
        <>
          {canShowAll ? (
            <button
              type="button"
              aria-pressed={allShown}
              className={cn(menuItemClass, allShown && 'bg-neutral-100')}
              onClick={() => { switchClient(null); close(); }}
            >
              <AllMark size={28} />
              <span className="min-w-0 flex-1 truncate">All clients</span>
              {allShown ? <Check className="h-4 w-4 shrink-0" aria-hidden /> : null}
            </button>
          ) : null}
          {clients.map((client) => {
            const selected = !allShown && client.id === activeClient?.id;
            return (
              <button
                key={client.id}
                type="button"
                aria-pressed={selected}
                className={cn(menuItemClass, selected && 'bg-neutral-100')}
                onClick={() => { switchClient(client); close(); }}
              >
                <HexAvatar name={client.name} size={28} />
                <span className="min-w-0 flex-1 truncate">{client.name}</span>
                {selected ? <Check className="h-4 w-4 shrink-0" aria-hidden /> : null}
              </button>
            );
          })}
          {!isClientOnly && activeClient && !allShown ? (
            <Link to={`/app/clients/${activeClient.id}`} onClick={close} className={cn(menuItemClass, 'mt-1.5 border-t border-neutral-200 pt-3')}>
              <Building2 className="h-4 w-4" aria-hidden /> Pages, Canva and people
            </Link>
          ) : null}
        </>
      )}
    </Menu>
  );
}
