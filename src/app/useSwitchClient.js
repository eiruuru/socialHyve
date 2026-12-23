import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useClient } from '@/lib/clientContext';

/** Pages that can show every client at once. */
export const ALL_CLIENTS_PAGE = /^\/app\/(home|queue|calendar)$/;

const POST_PAGE = /^\/app\/posts\/(?!new|import)/;

/** Where the page goes when another client is picked, or null to stay and show the new client. */
export function pathAfterSwitch(pathname, clientId) {
  if (POST_PAGE.test(pathname)) return '/app/calendar';
  if (pathname === '/app/queue') return '/app/queue';
  if (/^\/app\/clients(\/|$)/.test(pathname)) return clientId ? `/app/clients/${clientId}` : '/app/clients';
  if (pathname === '/app/people') return clientId ? `/app/people?show=${clientId}` : '/app/people';
  return null;
}

/** Pick a client, or null for all of them, and start the page over for that choice. */
export function useSwitchClient() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { setActiveClient, showAllClients } = useClient();

  return useCallback((client) => {
    if (client) setActiveClient(client);
    else showAllClients();
    const next = pathAfterSwitch(pathname, client?.id);
    if (next) navigate(next, { replace: next === pathname });
    window.scrollTo(0, 0);
  }, [navigate, pathname, setActiveClient, showAllClients]);
}
