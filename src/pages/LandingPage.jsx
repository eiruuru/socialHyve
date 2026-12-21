import { Link } from 'react-router-dom';
import { DocumentMeta } from '@/components/DocumentMeta';
import { PAGE_DESCRIPTIONS } from '@/lib/pageMeta';
import HexOutlines from '@/components/brand/HexOutlines';
import { PlannerPreview } from '@/features/marketing/PlannerPreview';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { MarketingChromeFrame } from '@/features/marketing/MarketingChromeFrame';
import { MARKETING_SCREENSHOTS } from '@/features/marketing/marketingAssets';
import {
  MarketingFooter,
  MarketingHeader,
  MarketingPage,
  MarketingPrimaryCta,
} from '@/features/marketing/MarketingNav';
import {
  CalendarDemo,
  ComposerDemo,
  InteractionsDemo,
  PreviewGridDemo,
  QueueDemo,
} from '@/features/marketing/MarketingDemos';
import {
  Building2,
  Calendar,
  ClipboardCheck,
  Grid3X3,
  Link2,
  MessageSquare,
  Palette,
  SlidersHorizontal,
  Users,
  History,
} from 'lucide-react';

const FEATURES = [
  {
    icon: Building2,
    title: 'Multi-client workspace',
    desc: 'Name your workspace, manage every brand from one hive, and switch clients without mixing posts or approvals.',
  },
  {
    icon: Link2,
    title: 'Workspace Meta pool',
    desc: 'Connect Facebook logins once, import Pages and Instagram accounts, then assign them per client via Social Links.',
  },
  {
    icon: SlidersHorizontal,
    title: 'Fine-Tune overrides',
    desc: 'Per-platform captions, schedules, placements (Feed, Carousel, Reels, Stories), and FB URL shortening.',
  },
  {
    icon: ClipboardCheck,
    title: 'Approval queue',
    desc: 'Review pending posts in a visual grid with Past due urgency, bulk approve, and a Published archive tab.',
  },
  {
    icon: Calendar,
    title: 'Content calendar',
    desc: 'Month and week views, drag to reschedule, spot overdue posts, and bulk-import plans from CSV.',
  },
  {
    icon: Grid3X3,
    title: 'IG grid preview',
    desc: 'See how a draft fits your Instagram aesthetic alongside recent and future scheduled posts.',
  },
  {
    icon: MessageSquare,
    title: 'Interactions inbox',
    desc: 'Reply to Facebook and Instagram comments and DMs in one place — assign, archive, and link to posts.',
  },
  {
    icon: Palette,
    title: 'Canva import',
    desc: 'Pull finished designs from Canva straight into the composer — no manual downloads.',
  },
  {
    icon: Users,
    title: 'Client review portal',
    desc: 'Share a review link so Creatives QA can approve or request changes without full app access.',
  },
  {
    icon: History,
    title: 'Activity log',
    desc: 'Owners and admins can audit post publishes, deletes, and team changes from Settings → Activity.',
  },
];

const FAQ_TEASERS = [
  {
    q: 'How do I connect Meta for a new client?',
    a: 'Settings → Meta Accounts to import pages, then Social Links to assign them to each client.',
    href: '/faq#getting-started',
  },
  {
    q: 'Can I schedule FB and IG differently?',
    a: 'Use Fine tune in the composer for per-platform captions, schedules, and placements.',
    href: '/faq#composer',
  },
  {
    q: 'How does URL shortening work?',
    a: 'Enable Shorten URLs in Fine tune — links become socialhyve.app/s/… when you publish to Facebook.',
    href: '/faq#composer',
  },
  {
    q: 'What happens if approval misses the schedule?',
    a: 'Posts show Past due but do not auto-publish until approved and scheduled.',
    href: '/faq#approval-queue',
  },
  {
    q: 'Can Creatives QA work without a full login?',
    a: 'Yes — send them a client review link or invite them as Creatives QA.',
    href: '/faq#team-roles',
  },
  {
    q: 'Where do comments and DMs show up?',
    a: 'Engagement → Interactions syncs Facebook and Instagram threads for assigned accounts.',
    href: '/faq#interactions',
  },
];

const SHOWCASES = [
  {
    key: 'queue',
    label: 'Approval queue',
    title: 'Review at a glance',
    desc: 'Needs review, Approved, All active, and Published tabs — with urgency badges and bulk approve.',
    asset: MARKETING_SCREENSHOTS.queue,
    Demo: QueueDemo,
    splitLayout: true,
  },
  {
    key: 'composer',
    label: 'Composer + Fine-Tune',
    title: 'Draft once, tune per platform',
    desc: 'Live previews, AI Caption, Canva import, and optional Fine-Tune for FB/IG overrides.',
    asset: MARKETING_SCREENSHOTS.composer,
    Demo: ComposerDemo,
    altBg: true,
  },
  {
    key: 'calendar',
    label: 'Content calendar',
    title: 'Plan and reschedule visually',
    desc: 'Month or week view, drag posts to new dates, and spot Past due content while planning.',
    asset: MARKETING_SCREENSHOTS.calendar,
    Demo: CalendarDemo,
  },
  {
    key: 'interactions',
    label: 'Interactions',
    title: 'One inbox for comments and DMs',
    desc: 'Sync Facebook and Instagram engagement, reply in-thread, assign teammates, and archive resolved threads.',
    asset: MARKETING_SCREENSHOTS.interactions,
    Demo: InteractionsDemo,
    altBg: true,
  },
  {
    key: 'previewGrid',
    label: 'Live previews',
    title: 'See the grid before you publish',
    desc: 'Toggle IG grid mode to preview how a draft sits among recent and scheduled posts.',
    asset: MARKETING_SCREENSHOTS.previewGrid,
    Demo: PreviewGridDemo,
  },
];

function ShowcaseSection({ title, desc, asset, Demo, altBg = false, priority = false, splitLayout = false }) {
  const frame = (
    <MarketingChromeFrame
      url={asset.url}
      screenshot={asset.src}
      screenshotAlt={asset.alt}
      priority={priority}
    >
      <Demo />
    </MarketingChromeFrame>
  );

  return (
    <section className={altBg ? 'border-t border-neutral-200 bg-paper-alt px-4 py-20 sm:px-6' : 'mx-auto max-w-6xl px-4 py-20 sm:px-6'}>
      <div className={cn(altBg ? 'mx-auto max-w-6xl' : undefined, 'min-w-0')}>
        {splitLayout ? (
          <div className="grid min-w-0 items-center gap-6 sm:gap-8 lg:grid-cols-2 lg:gap-12">
            <div className="min-w-0">
              <h2 className="font-display text-3xl font-bold tracking-tight">{title}</h2>
              <p className="mt-2 text-neutral-600">{desc}</p>
            </div>
            <div className="min-w-0">{frame}</div>
          </div>
        ) : (
          <>
            <h2 className="font-display text-3xl font-bold tracking-tight">{title}</h2>
            <p className="mt-2 max-w-2xl text-neutral-600">{desc}</p>
            <div className="mt-6 min-w-0 sm:mt-8">{frame}</div>
          </>
        )}
      </div>
    </section>
  );
}

export default function LandingPage() {
  return (
    <MarketingPage>
      <DocumentMeta title="Social scheduling & approval" description={PAGE_DESCRIPTIONS.landing} />
      <MarketingHeader />

      <section className="px-4 pb-20 pt-14 sm:px-6 md:pt-20">
        <div className="mx-auto grid min-w-0 max-w-6xl items-center gap-12 lg:grid-cols-[1fr_1.15fr]">
          <div className="min-w-0">
            <h1 className="font-display text-4xl font-bold leading-[1.05] tracking-tight text-ink sm:text-5xl xl:text-[3.5rem]">
              Plan a month of posts in one sitting.
            </h1>
            <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-neutral-600">
              Draft, get client approval and schedule to Facebook and Instagram from one calendar, with your Canva designs pulled straight in.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <MarketingPrimaryCta size="lg" />
              <Button size="lg" variant="outline" asChild>
                <Link to="/pricing">See pricing</Link>
              </Button>
            </div>
            <p className="mt-4 text-sm text-neutral-500">Invite-only while we onboard agencies managing several brands.</p>
          </div>
          <PlannerPreview />
        </div>
      </section>

      <section className="relative overflow-hidden bg-ink px-4 py-24 text-white sm:px-6">
        <HexOutlines className="pointer-events-none absolute -right-24 -top-10 hidden h-[420px] w-[420px] opacity-40 md:block" />
        <div className="relative mx-auto max-w-6xl">
          <h2 className="max-w-2xl font-display text-3xl font-bold tracking-tight text-white md:text-4xl">Draft, review, publish. Every client, one flow.</h2>
          <ol className="mt-12 grid gap-4 md:grid-cols-3">
            {[
              { n: '1', title: 'Draft', desc: 'Compose with live Facebook and Instagram previews, Canva imports, AI captions and per-platform fine-tuning.' },
              { n: '2', title: 'Review', desc: 'Send posts for approval. Clients approve or request changes from a review link, no login needed.' },
              { n: '3', title: 'Publish', desc: 'Approved posts go out on schedule to the right Pages, with short links and the right placements.' },
            ].map((item) => (
              <li key={item.title} className="rounded-[14px] border border-white/10 bg-white/[0.04] p-6">
                <span className="mb-5 flex h-10 w-10 items-center justify-center rounded-[10px] bg-honey font-display font-bold text-ink">{item.n}</span>
                <h3 className="font-display text-xl font-semibold text-white">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/65">{item.desc}</p>
              </li>
            ))}
          </ol>
          <div className="mt-12"><MarketingPrimaryCta size="lg" /></div>
        </div>
      </section>

      <section className="border-b border-honey/30 bg-honey-light/40 px-4 py-24 sm:px-6">
        <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[1fr_2.2fr]">
          <div>
            <h2 className="font-display text-3xl font-bold tracking-tight md:text-4xl">Built for agencies and in-house teams</h2>
            <p className="mt-4 text-neutral-600">Everything a social team needs to run several brands without mixing them up.</p>
          </div>
          <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="border-t border-honey/40 pt-5">
                <Icon className="mb-3 h-5 w-5 text-[var(--coral)]" />
                <h3 className="font-display text-lg font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-neutral-600">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {SHOWCASES.map((showcase, index) => (
        <ShowcaseSection key={showcase.key} {...showcase} priority={index === 0} />
      ))}

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="rounded-hyve-lg border border-neutral-200 bg-white p-6 shadow-hyve-sm sm:p-8 md:p-10">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Questions? We wrote it down.</h2>
              <p className="mt-2 max-w-md text-sm text-neutral-600">
                Step-by-step help for workspace setup, Meta pool, Fine-Tune, approvals, calendar, Interactions, and more.
              </p>
            </div>
            <Button asChild>
              <Link to="/faq">Read the FAQ</Link>
            </Button>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FAQ_TEASERS.map(({ q, a, href }) => (
              <Link
                key={q}
                to={href}
                className="rounded-hyve-sm border border-neutral-200 bg-paper-alt px-4 py-3 transition-colors hover:border-honey/40 hover:bg-honey-light/10"
              >
                <p className="text-sm font-semibold text-ink">{q}</p>
                <p className="mt-1 text-xs text-neutral-600">{a}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-honey px-4 py-20 text-ink sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-8 md:flex-row md:items-center">
          <div className="max-w-xl">
            <h2 className="font-display text-3xl font-bold tracking-tight md:text-5xl">Get your next month planned this week.</h2>
            <p className="mt-3 text-ink/75">socialHyve is invite-only while we onboard teams. Join the waitlist and we&apos;ll reach out when a spot opens.</p>
          </div>
          <Button size="lg" asChild className="shrink-0 bg-ink text-white hover:bg-ink-soft">
            <Link to="/waitlist">Join the waitlist</Link>
          </Button>
        </div>
      </section>

      <MarketingFooter />
    </MarketingPage>
  );
}
