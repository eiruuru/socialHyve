import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { invokeFunction } from '@/lib/supabaseFunctions';
import { showToast } from '@/lib/toast';

const PERMISSIONS = ['business_management', 'pages_show_list', 'pages_read_engagement', 'pages_manage_posts', 'instagram_basic', 'instagram_content_publish', 'read_insights', 'instagram_manage_insights'];

const STEPS = [
  ['Open System users', 'In Meta Business, press Add and name it socialHyve posting. The Employee role is enough.'],
  ['Assign assets', 'Tick your clients\' Facebook pages and Instagram accounts with full access, and the socialHyve app. If the app is not listed, add it first under Accounts, Apps.'],
  ['Generate a token', 'Pick the socialHyve app, set the expiry to Never, and tick the permissions below. The last two are for reach; leave them out if they are not listed.'],
];

/** Connect through the Meta Business portfolio, so nobody has to log in every 90 days. */
export function BusinessConnect({ onConnected }) {
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const connect = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { accounts } = await invokeFunction('metaConnectBusiness', { token });
      setToken('');
      showToast({ title: 'Your Business portfolio is connected', description: `${accounts} pages and accounts now post through it.`, variant: 'success' });
      onConnected();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="business-connect" className="rounded-[24px] bg-ink p-6 text-white md:p-8">
      <h2 id="business-connect" className="max-w-xl text-balance font-display text-2xl font-semibold md:text-3xl">Stop logging in every 90 days</h2>
      <p className="mt-2 max-w-prose text-white/75">Connect your Meta Business portfolio once. Pages, clients and planned posts stay as they are.</p>
      <p className="mt-5 max-w-prose rounded-[14px] bg-honey-light px-4 py-3 text-ink">
        <strong className="font-semibold">This works for one Business portfolio only.</strong> Pages of several separate businesses? Use the personal login above.
      </p>
      <ol className="mt-7 grid gap-x-8 gap-y-5 md:grid-cols-3">
        {STEPS.map(([title, text], index) => (
          <li key={title} className="border-t border-white/20 pt-3">
            <h3 className="font-semibold"><span className="mr-2 font-mono text-honey">{index + 1}</span>{title}</h3>
            <p className="mt-1 text-sm text-white/75">{text}</p>
          </li>
        ))}
      </ol>
      <ul aria-label="Permissions to tick" className="mt-5 flex flex-wrap gap-2">
        {PERMISSIONS.map((name) => <li key={name} className="rounded-full bg-white/10 px-3 py-1 font-mono text-xs">{name}</li>)}
      </ul>
      <Button asChild variant="outline-light" className="mt-6">
        <a href="https://business.facebook.com/settings/system-users" target="_blank" rel="noreferrer">Open System users <ArrowUpRight className="h-4 w-4" aria-hidden /></a>
      </Button>
      <form onSubmit={connect} className="mt-7 border-t border-white/20 pt-6">
        <label htmlFor="business-token" className="block font-semibold">Paste the token here</label>
        <p id="business-token-hint" className="mt-1 text-sm text-white/75">It is stored encrypted and never shown again. Don&apos;t send it to anyone in a chat or email.</p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Input id="business-token" type="password" autoComplete="off" required value={token} onChange={(event) => setToken(event.target.value)} aria-describedby="business-token-hint" className="h-12 flex-1 text-base text-ink md:h-12" />
          <Button type="submit" size="lg" disabled={busy}>{busy ? 'Checking…' : 'Connect'}</Button>
        </div>
        {error ? <p role="alert" className="mt-3 rounded-[14px] bg-rust-pale px-4 py-3 text-rust">{error}</p> : null}
      </form>
    </section>
  );
}
