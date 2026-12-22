import { Navigate } from 'react-router-dom';
import { useMembership } from '@/lib/membershipContext';

/** Pages about clients and people are for the agency, not for client logins. */
export function TeamOnly({ children }) {
  const { isClientOnly, loading } = useMembership();
  if (loading) return null;
  return isClientOnly ? <Navigate to="/app/home" replace /> : children;
}
