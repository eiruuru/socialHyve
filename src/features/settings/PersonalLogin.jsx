import { Button } from '@/components/ui/button';

const FACTS = [
  ['One login, all your pages', 'It reaches every page your profile manages, also when they belong to different businesses. Tick each page and Instagram account in the Facebook window.'],
  ['Renew it about every 90 days', 'We remind you 14, 7, 3 and 1 days before. Log in again with the same profile and everything stays in place.'],
  ['Posts go to pages, not to your profile', 'Your own timeline is never used. Instagram has to be a Business or Creator account linked to a page.'],
];

/** For somebody who manages pages of several businesses from their own Facebook profile. */
export function PersonalLogin({ onLogin, busy }) {
  return (
    <section aria-labelledby="personal-login" className="rounded-[24px] bg-honey p-6 text-ink md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-5">
        <div>
          <h2 id="personal-login" className="max-w-xl text-balance font-display text-2xl font-semibold md:text-3xl">Managing several businesses from your own profile?</h2>
          <p className="mt-2 max-w-prose">Log in with your personal Facebook. There is nothing to set up in Meta Business.</p>
        </div>
        <Button size="lg" onClick={onLogin} disabled={busy} className="bg-ink text-white hover:bg-ink/85">Log in with Facebook</Button>
      </div>
      <ul className="mt-7 grid gap-x-8 gap-y-5 md:grid-cols-3">
        {FACTS.map(([title, text]) => (
          <li key={title} className="border-t border-ink/25 pt-3">
            <h3 className="font-semibold">{title}</h3>
            <p className="mt-1 text-sm">{text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
