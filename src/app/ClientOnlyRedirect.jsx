import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMembership } from '@/lib/membershipContext';
import { useClient } from '@/lib/clientContext';
import { hasCreativesQaAccess, hasGuestAccess } from '@/lib/clientRoles';

function isClientAllowedPath(pathname, membership) {
  if (pathname.includes('/login')) return true;
  if (pathname === '/app' || pathname === '/app/') return true;
  if (pathname === '/app/settings/account') return true;
  if (pathname === '/app/help') return true;
  if (pathname === '/app/home') return true;

  const qaAccess = hasCreativesQaAccess(membership);
  const guestAccess = hasGuestAccess(membership);


  if (pathname === '/app/queue') return qaAccess;
  if (pathname === '/app/calendar') return qaAccess || guestAccess;
  if (/^\/app\/posts\/[^/]+\/edit$/.test(pathname)) return qaAccess;
  if (/^\/app\/posts\/[^/]+$/.test(pathname)) return qaAccess || guestAccess;

  return false;
}

export function ClientOnlyRedirect() {
  const navigate = useNavigate();
  const location = useLocation();
  const membership = useMembership();
  const { isClientOnly, clientMemberships, loading } = membership;
  const { loading: clientsLoading } = useClient();

  useEffect(() => {
    if (loading || clientsLoading || !isClientOnly) return;

    if (!isClientAllowedPath(location.pathname, membership)) {
      navigate('/app/home', { replace: true });
    }
  }, [membership, isClientOnly, clientMemberships, loading, clientsLoading, location.pathname, navigate]);

  return null;
}
