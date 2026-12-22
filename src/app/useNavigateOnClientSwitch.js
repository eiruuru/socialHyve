import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useClient } from '@/lib/clientContext';

const POST_PAGE = /^\/app\/posts\/(?!new|import)/;

/** A single post belongs to one client, so switching clients from a post page goes back to the calendar. */
export function useNavigateOnClientSwitch() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { activeClient, clientChosenAt } = useClient();
  const handledRef = useRef(clientChosenAt);

  useEffect(() => {
    if (handledRef.current === clientChosenAt) return;
    handledRef.current = clientChosenAt;
    if (POST_PAGE.test(pathname)) navigate('/app/calendar', { replace: true });
  }, [activeClient?.id, clientChosenAt, navigate, pathname]);
}
