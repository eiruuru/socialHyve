import { DocumentMeta } from '@/components/DocumentMeta';
import { MarketingPage, MarketingTitle } from '@/features/marketing/MarketingNav';
import { PlanCards } from '@/features/marketing/PlanCards';
import { Questions } from '@/features/marketing/Questions';
import { PAGE_DESCRIPTIONS } from '@/lib/pageMeta';
import { PLANS, SUPPORT_EMAIL } from '@/lib/plans';

const { starter, pro } = PLANS;

const ROWS = [
  ['Clients', starter.limits.clients, pro.limits.clients],
  ['People on your team', 'Just you', pro.limits.team],
  ['Client logins', 'Not included', 'As many as you like'],
  ['Review links without a login', 'Yes', 'Yes'],
  ['Posts, Reels and Stories', 'As many as you like', 'As many as you like'],
  ['AI captions in each client\'s voice', 'Yes', 'Yes'],
  ['Canva designs in your posts', 'Not included', 'Yes'],
];

const QUESTIONS = [
  { q: 'How do I pay?', a: 'By card, once a month. Creem handles the payment and sends the receipts, so your card details never reach us. Tax is added where the law asks for it.' },
  { q: 'Can I change plans later?', a: 'Yes, from Settings, Billing. Moving up works right away and what you already paid that month counts towards it.' },
  { q: 'What happens to my work if I move down or cancel?', a: 'Nothing is deleted. You keep the clients and posts you have, and can add new ones again once you are under your plan\'s number.' },
  { q: 'I have more than 10 clients', a: `Write to ${SUPPORT_EMAIL} and tell us how many. We will work out a price with you.` },
];

export default function PricingPage() {
  return (
    <MarketingPage>
      <DocumentMeta title="Pricing" description={PAGE_DESCRIPTIONS.pricing} />
      <div className="mx-auto max-w-6xl px-4 pb-24 pt-12 md:px-6 md:pt-20">
        <MarketingTitle title="One price for the whole workspace">No fee per page and no fee per post. Prices are in US dollars, before tax.</MarketingTitle>
        <div className="mt-10"><PlanCards headingLevel="h2" /></div>

        <h2 className="mb-6 mt-20 font-display text-3xl font-bold tracking-tight md:text-4xl">Side by side</h2>
        <table className="w-full table-fixed text-left">
          <thead>
            <tr className="border-b-2 border-ink align-bottom">
              <th scope="col" className="w-2/5 py-3 pr-3"><span className="sr-only">What you get</span></th>
              <th scope="col" className="py-3 pr-3 font-display text-lg font-semibold">{starter.name}</th>
              <th scope="col" className="py-3 font-display text-lg font-semibold">{pro.name}</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([label, ...values]) => (
              <tr key={label} className="border-b border-neutral-300 align-top">
                <th scope="row" className="py-4 pr-3 font-semibold">{label}</th>
                {values.map((value, index) => <td key={index} className={value === 'Not included' ? 'py-4 pr-3 text-neutral-500' : 'py-4 pr-3'}>{value}</td>)}
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-20 max-w-4xl">
          <h2 className="mb-6 font-display text-3xl font-bold tracking-tight md:text-4xl">About paying</h2>
          <Questions items={QUESTIONS} />
        </div>
      </div>
    </MarketingPage>
  );
}
