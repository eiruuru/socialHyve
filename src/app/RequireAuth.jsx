import { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { EmptyHiveState } from '@/components/EmptyHiveState';
import { InviteAcceptanceGate } from './InviteAcceptanceGate';
import { WelcomePasswordChangeDialog } from '@/components/auth/WelcomePasswordChangeDialog';
import { getProfileMustChangePassword } from '@/lib/admin';
import { readStart, writeStart } from '@/lib/startCache';
import { warmUpPages } from './pages';

export function RequireAuth() {
  const { isAuthenticated, isLoadingAuth, needsNewPassword, user } = useAuth();
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [passwordCheckDone, setPasswordCheckDone] = useState(false);

  useEffect(() => {
    if (!isAuthenticated || isLoadingAuth) {
      setPasswordCheckDone(false);
      setMustChangePassword(false);
      return;
    }

    // Whoever had a good password last time goes straight in while this is checked again.
    if (readStart('password-ok', user?.id)) setPasswordCheckDone(true);
    getProfileMustChangePassword()
      .then((mustChange) => {
        setMustChangePassword(mustChange);
        writeStart('password-ok', user?.id, !mustChange);
      })
      .catch(() => setMustChangePassword(false))
      .finally(() => setPasswordCheckDone(true));
  }, [isAuthenticated, isLoadingAuth, user?.id]);

  useEffect(() => (isAuthenticated ? warmUpPages() : undefined), [isAuthenticated]);

  if (isLoadingAuth || (isAuthenticated && !passwordCheckDone)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper">
        <EmptyHiveState title="Loading…" compact />
      </div>
    );
  }

  if (!isAuthenticated || needsNewPassword) {
    return <Navigate to="/app/login" replace />;
  }

  return (
    <>
      <WelcomePasswordChangeDialog
        open={mustChangePassword}
        email={user?.email}
        onComplete={() => setMustChangePassword(false)}
      />
      {!mustChangePassword ? (
        <InviteAcceptanceGate>
          <Outlet />
        </InviteAcceptanceGate>
      ) : null}
    </>
  );
}
