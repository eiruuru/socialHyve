import { Navigate, useLocation, useParams } from 'react-router-dom';
import { useClient } from '@/lib/clientContext';
import { useMembership } from '@/lib/membershipContext';

/** Old addresses for one client's settings, such as the one Canva sends people back to. */
export function ToClientPage({ people = false }) {
  const params = useParams();
  const { search } = useLocation();
  const { isClientOnly, loading: roleLoading } = useMembership();
  const { activeClient, loading } = useClient();
  if (roleLoading) return null;
  if (isClientOnly) return <Navigate to="/app/home" replace />;
  const query = new URLSearchParams(search);
  const id = params.clientId || query.get('clientId') || activeClient?.id;
  if (!id) return loading ? null : <Navigate to="/app/clients" replace />;
  if (people) return <Navigate to={`/app/people?show=${id}`} replace />;
  query.delete('clientId');
  return <Navigate to={`/app/clients/${id}${query.size ? `?${query}` : ''}`} replace />;
}
