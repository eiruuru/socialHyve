import { Navigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useDocumentMeta } from '@/components/DocumentMeta';
import { Logo } from '@/components/brand/Logo';
import { HexAvatar } from '@/components/brand/HexAvatar';
import { DEMO_REVIEW_TOKEN, DEMO_USERS } from './demoUsers';
import { demoAllowed, enterDemo } from './demoMode';

/** /demo: pick who to be. Only on previews and local builds, never on the live site. */
export default function DemoStart() {
  useDocumentMeta({ title: 'Demo', noIndex: true });
  if (!demoAllowed()) return <Navigate to="/app/login" replace />;
  return (
    <main className="min-h-dvh bg-paper px-4 py-8 md:py-16">
      <div className="mx-auto max-w-3xl rounded-[24px] bg-ink p-6 text-white md:p-10">
        <Logo variant="dark" />
        <h1 className="mt-10 font-display text-4xl font-bold leading-tight md:text-5xl">Who do you want to be?</h1>
        <p className="mt-3 max-w-xl text-white/75">
          A made-up agency with three clients and a few weeks of posts. Everything stays in this browser and nothing is posted.
        </p>
        <div className="mt-8 divide-y divide-white/15 border-y border-white/15">
          {Object.entries(DEMO_USERS).map(([key, person]) => (
            <button
              key={key}
              type="button"
              onClick={() => enterDemo(key)}
              className="group flex w-full items-center gap-4 py-4 text-left"
            >
              <HexAvatar name={person.name} size={44} />
              <span className="min-w-0 flex-1">
                <span className="block font-display text-lg font-semibold">{person.label}</span>
                <span className="block text-sm text-white/70">{person.blurb}</span>
              </span>
              <ArrowRight className="h-5 w-5 shrink-0 text-honey transition-transform duration-150 ease-hive group-hover:translate-x-1" aria-hidden />
            </button>
          ))}
          <button type="button" onClick={() => enterDemo('owner', `/review/${DEMO_REVIEW_TOKEN}`)} className="group flex w-full items-center gap-4 py-4 text-left">
            <HexAvatar name="Tidal Coffee" size={44} />
            <span className="min-w-0 flex-1">
              <span className="block font-display text-lg font-semibold">Client with a link</span>
              <span className="block text-sm text-white/70">No login at all. Opens the review link the agency sent.</span>
            </span>
            <ArrowRight className="h-5 w-5 shrink-0 text-honey transition-transform duration-150 ease-hive group-hover:translate-x-1" aria-hidden />
          </button>
        </div>
      </div>
    </main>
  );
}
