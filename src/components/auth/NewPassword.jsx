import { useState } from 'react';
import { DoorPage } from '@/components/shell/DoorPage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/lib/AuthContext';
import { supabase } from '@/lib/supabase';

/** Where the link in a password reset email ends up. */
export function NewPassword() {
  const { user, passwordSaved } = useAuth();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async (event) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    const { error: failed } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (failed) setError(failed.message);
    else passwordSaved();
  };

  return (
    <DoorPage title="Pick a new password" text="After this you go straight back to your calendar.">
      <form onSubmit={save} className="space-y-5">
        <input type="hidden" name="username" autoComplete="username" value={user?.email || ''} readOnly />
        <div>
          <label htmlFor="new-password" className="mb-1.5 block text-sm font-semibold">New password</label>
          <Input id="new-password" type="password" autoComplete="new-password" required minLength={8} aria-describedby="new-password-hint" value={password} onChange={(event) => setPassword(event.target.value)} className="h-12 text-base md:h-12" />
          <p id="new-password-hint" className="mt-1.5 text-sm text-neutral-600">At least 8 characters.</p>
        </div>
        {error ? <p role="alert" className="rounded-[14px] bg-rust-pale px-4 py-3 text-rust">{error}</p> : null}
        <Button type="submit" size="lg" className="w-full" disabled={saving}>{saving ? 'Saving…' : 'Save and continue'}</Button>
      </form>
    </DoorPage>
  );
}
