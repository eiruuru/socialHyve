import { Link } from 'react-router-dom';
import { DocumentMeta } from '@/components/DocumentMeta';
import { HexOutlines } from '@/components/brand/HexOutlines';
import { Button } from '@/components/ui/button';
import { HeroPlanner } from '@/features/marketing/HeroPlanner';
import { MarketingCta, MarketingPage } from '@/features/marketing/MarketingNav';
import { PlanCards } from '@/features/marketing/PlanCards';
import { Questions } from '@/features/marketing/Questions';
import { artUrl, GRID } from '@/features/marketing/sampleBrands';
import { VoicePicker } from '@/features/marketing/VoicePicker';
import { PAGE_DESCRIPTIONS } from '@/lib/pageMeta';
import { cn } from '@/lib/utils';

const ALSO = [
  ['Reels and Stories', 'Plan them next to your normal posts, with the right preview for each.'],
  ['One post, two platforms', 'Write once. Change the caption, the photo or the time for Facebook or Instagram only when you want to.'],
  ['Canva inside', 'Pick a finished design from the client\'s Canva without downloading a thing.'],
  ['Drag to move', 'Something came up? Pull the post to another day.'],
  ['A spreadsheet will do', 'Bring in a month of drafts from a CSV file.'],
  ['Everybody sees their part', 'Editors write, managers approve, clients see only their own brand.'],
];

const QUESTIONS = [
  { q: 'Do my clients need an account?', a: 'No. You send one link for a whole week or month of posts. They type their name, approve or ask for changes, and you hear about it right away.' },
  { q: 'Can a post go out before the client says yes?', a: 'Not by accident. Posts wait for a yes unless you switch that rule off for your workspace.' },
  { q: 'Which platforms can I post to?', a: 'Facebook pages and Instagram professional accounts: photos, carousels, videos, Reels and Stories.' },
  { q: 'What happens if something fails to post?', a: 'You get a notice that says what went wrong, and the post waits for you with a button to try again.' },
  { q: 'Can I keep clients apart?', a: 'Yes. Each client has their own pages, Canva, brand voice, calendar and people. Nobody sees another client\'s posts.' },
  { q: 'Can I cancel?', a: 'Any time, from your billing page. Everything stays open until the end of the month you paid for.' },
];

export default function LandingPage() {
  return (
    <MarketingPage>
      <DocumentMeta title="Plan, approve and publish social posts" description={PAGE_DESCRIPTIONS.landing} />

      <section className="mx-auto max-w-6xl px-4 pb-16 pt-12 md:px-6 md:pt-20 lg:pb-32">
        <div className="mb-10 grid items-end gap-6 lg:mb-14 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-12">
          <h1 className="text-balance font-display text-[2.75rem] font-bold leading-[1] tracking-tight sm:text-6xl lg:text-[5.25rem]">Plan a month of posts in one sitting.</h1>
          <div>
            <p className="text-lg leading-relaxed text-neutral-700">Write it, get your client&apos;s yes, and let it post itself to Facebook and Instagram. Made for agencies with more than one brand to look after.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <MarketingCta />
              <Button size="lg" variant="outline" asChild><Link to="/pricing">See the prices</Link></Button>
            </div>
          </div>
        </div>
        <HeroPlanner />
      </section>

      <section className="mx-3 rounded-[28px] bg-ink text-white md:mx-6">
        <div className="mx-auto max-w-6xl px-4 py-16 md:px-6 md:py-24">
          <h2 className="max-w-3xl text-balance font-display text-4xl font-bold leading-[1.05] tracking-tight md:text-6xl">Captions that sound like the client, not like a robot.</h2>
          <p className="mb-10 mt-5 max-w-xl text-lg text-white/75">Write down how each client talks. Every time you are stuck, you get three captions in that voice, and can ask for shorter or longer ones.</p>
          <VoicePicker />
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 md:px-6 md:py-28 lg:grid-cols-2 lg:gap-20">
        <div>
          <h2 className="text-balance font-display text-4xl font-bold leading-[1.05] tracking-tight md:text-6xl">See the grid before their followers do.</h2>
          <p className="mt-5 max-w-lg text-lg text-neutral-700">The posts you planned sit on top of the ones already out. Two orange posts side by side? Swap them now, not after.</p>
        </div>
        <div className="mx-auto w-full max-w-[420px] rounded-[32px] border border-neutral-200 bg-white p-4">
          <p className="flex items-center gap-3 px-1 pb-4"><img src={artUrl('clay-bowls')} alt="" className="h-11 w-11 rounded-full object-cover" /><span><span className="block font-semibold leading-tight">clayhouse.shop</span><span className="block text-sm text-neutral-600">3 planned, 6 already out</span></span></p>
          <ul className="grid grid-cols-3 gap-1 overflow-hidden rounded-[18px]" aria-label="An Instagram grid with planned posts first">
            {GRID.map((art, index) => (
              <li key={`${art}-${index}`} className="relative">
                <img src={artUrl(art)} alt="" className={cn('aspect-[4/5] w-full object-cover', index > 2 && 'opacity-60')} />
                {index < 3 ? <span className="absolute left-1.5 top-1.5 rounded-full bg-honey px-2 py-0.5 text-xs font-semibold">{['Fri', 'Wed', 'Mon'][index]}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-neutral-100">
        <div className="mx-auto max-w-6xl px-4 py-20 md:px-6 md:py-24">
          <h2 className="mb-10 font-display text-3xl font-bold tracking-tight md:text-5xl">Also taken care of</h2>
          <dl className="grid gap-x-16 md:grid-cols-2">
            {ALSO.map(([title, text]) => (
              <div key={title} className="border-t border-neutral-300 py-6">
                <dt className="font-display text-xl font-semibold">{title}</dt>
                <dd className="mt-1.5 max-w-md text-neutral-700">{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20 md:px-6 md:py-28">
        <h2 className="mb-10 max-w-2xl text-balance font-display text-4xl font-bold leading-[1.05] tracking-tight md:text-6xl">Two plans. Pick by how many of you there are.</h2>
        <PlanCards />
      </section>

      <section className="mx-auto max-w-4xl px-4 pb-20 md:px-6 md:pb-28">
        <h2 className="mb-8 font-display text-3xl font-bold tracking-tight md:text-5xl">Good to know</h2>
        <Questions items={QUESTIONS} />
        <Link to="/faq" className="mt-6 inline-flex min-h-11 items-center font-semibold text-honey-dark underline underline-offset-4">More answers</Link>
      </section>

      <section className="mx-3 mb-6 overflow-hidden rounded-[28px] bg-honey md:mx-6">
        <div className="relative mx-auto max-w-6xl px-4 py-16 md:px-6 md:py-24">
          <HexOutlines color="#231F20" className="absolute -right-10 top-1/2 hidden h-80 w-80 -translate-y-1/2 lg:block" />
          <h2 className="max-w-2xl text-balance font-display text-4xl font-bold leading-[1.05] tracking-tight md:text-6xl">Next month could be done by lunch.</h2>
          <MarketingCta variant="dark" className="mt-8" />
        </div>
      </section>
    </MarketingPage>
  );
}
