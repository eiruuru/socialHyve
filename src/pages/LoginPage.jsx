import { useState, useEffect } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { acceptInvite, previewInvite } from '@/lib/organization';
import { formatClientRole, formatRoleLabel, isClientRole } from '@/lib/clientRoles';
import { savePendingInvite, clearPendingInvite } from '@/lib/membershipContext';
import { useAuth } from '@/lib/AuthContext';
import { INVITE_ONLY } from '@/lib/siteConfig';
import { DocumentMeta } from '@/components/DocumentMeta';
import { PAGE_DESCRIPTIONS } from '@/lib/pageMeta';
import { NewPassword } from '@/components/auth/NewPassword';
import { DoorPage } from '@/components/shell/DoorPage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function LoginPage() {
  const navigate = useNavigate();
  const { isAuthenticated, isLoadingAuth, needsNewPassword } = useAuth();
  const [searchParams] = useSearchParams();
  const orgToken = searchParams.get('invite');
  const clientToken = searchParams.get('clientInvite');
  const inviteToken = orgToken || clientToken;
  const inviteType = orgToken ? 'organization' : clientToken ? 'client' : null;

  const wantsSignup = searchParams.get('signup') === '1';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(() => !!inviteToken || (wantsSignup && !INVITE_ONLY));
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [invitePreview, setInvitePreview] = useState(null);
  const [inviteLoading, setInviteLoading] = useState(!!inviteToken);

  useEffect(() => {
    if (INVITE_ONLY && wantsSignup && !inviteToken) {
      navigate('/waitlist', { replace: true });
    }
  }, [wantsSignup, inviteToken, navigate]);

  useEffect(() => {
    if (isLoadingAuth || !isAuthenticated || inviteToken || needsNewPassword) return;
    navigate('/app', { replace: true });
  }, [isAuthenticated, isLoadingAuth, inviteToken, needsNewPassword, navigate]);

  useEffect(() => {
    if (!inviteToken || !inviteType) return;

    previewInvite(inviteToken, inviteType)
      .then((preview) => {
        setInvitePreview(preview);
        setEmail(preview.email || '');
        // Invite links are for new accounts; existing users can switch to sign in.
        setIsSignUp(true);
      })
      .catch((err) => setError(err.message))
      .finally(() => setInviteLoading(false));
  }, [inviteToken, inviteType]);

  useEffect(() => {
    if (isLoadingAuth || !isAuthenticated || !inviteToken || !inviteType) return;

    let cancelled = false;
    setLoading(true);

    acceptInvite(inviteToken, inviteType)
      .then((result) => {
        if (cancelled) return;
        clearPendingInvite();
        navigate(result.redirectTo || '/app', { replace: true });
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message);
        setLoading(false);
      });

    return () => { cancelled = true; };
  }, [isAuthenticated, isLoadingAuth, inviteToken, inviteType, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (isSignUp) {
        if (INVITE_ONLY && !inviteToken) {
          navigate('/waitlist');
          return;
        }
        const { error: signUpErr } = await supabase.auth.signUp({ email, password });
        if (signUpErr) throw signUpErr;
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({ email, password });
        if (signInErr) throw signInErr;
      }

      const { data: { session } } = await supabase.auth.getSession();

      if (inviteToken && inviteType) {
        if (session) {
          const result = await acceptInvite(inviteToken, inviteType);
          clearPendingInvite();
          navigate(result.redirectTo || '/app');
          return;
        }
        savePendingInvite(inviteType, inviteToken);
        setError('Check your email to confirm your account, then sign in. Your invite is waiting for you.');
        return;
      }

      navigate('/app');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!email.trim()) {
      setError('Enter your email first, then request a reset link.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/app/login`,
      });
      if (resetErr) throw resetErr;
      setResetSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const inviteRoleLabel = invitePreview
    ? (invitePreview.type === 'client' && isClientRole(invitePreview.role)
      ? formatClientRole(invitePreview.role)
      : formatRoleLabel(invitePreview.role))
    : null;

  if (needsNewPassword) return <NewPassword />;

  const accepting = inviteLoading || (isAuthenticated && inviteToken);
  const linkClass = 'min-h-11 font-semibold text-honey-dark underline underline-offset-4';

  return (
    <DoorPage
      title={invitePreview ? `Join ${invitePreview.label}` : 'Good to see you again'}
      text={invitePreview ? `You are invited as ${inviteRoleLabel}. ${isSignUp ? 'Pick a password and you are in.' : 'Sign in and you are in.'}` : 'Your calendar, your clients and their answers are where you left them.'}
    >
      <DocumentMeta title="Sign in" description={PAGE_DESCRIPTIONS.login} />
      {accepting ? (
        <p role="status" className="text-lg text-neutral-600">{isAuthenticated && !error ? 'Opening your workspace…' : error || 'Looking up your invite…'}</p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <h2 className="font-display text-3xl font-semibold">{isSignUp ? 'Create your account' : 'Sign in'}</h2>
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-sm font-semibold">Email</label>
            <Input id="login-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} readOnly={!!invitePreview?.email} className="h-12 text-base md:h-12" />
          </div>
          <div>
            <label htmlFor="login-password" className="mb-1.5 block text-sm font-semibold">Password</label>
            <Input id="login-password" type="password" autoComplete={isSignUp ? 'new-password' : 'current-password'} required value={password} onChange={(e) => setPassword(e.target.value)} className="h-12 text-base md:h-12" />
          </div>
          {error ? <p role="alert" className="rounded-[14px] bg-rust-pale px-4 py-3 text-rust">{error}</p> : null}
          {resetSent ? <p role="status" className="rounded-[14px] bg-moss-pale px-4 py-3 text-moss">We emailed you a link to get back in. Check your spam folder too.</p> : null}
          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {loading ? 'One moment…' : isSignUp ? 'Create account' : 'Sign in'}
          </Button>
          <div className="flex flex-wrap justify-between gap-x-6">
            {invitePreview || !INVITE_ONLY ? (
              <button type="button" className={linkClass} onClick={() => setIsSignUp(!isSignUp)}>{isSignUp ? 'I already have an account' : 'I need an account'}</button>
            ) : <Link to="/waitlist" className={`${linkClass} inline-flex items-center`}>Join the waitlist</Link>}
            {!isSignUp ? <button type="button" className={linkClass} onClick={handlePasswordReset} disabled={loading}>Forgot your password?</button> : null}
          </div>
        </form>
      )}
    </DoorPage>
  );
}
