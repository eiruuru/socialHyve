import { DocumentMeta } from '@/components/DocumentMeta';
import { MarketingPage, MarketingTitle } from '@/features/marketing/MarketingNav';
import { WAITLIST_EMAIL } from '@/lib/siteConfig';

export function LegalPageLayout({ title, description, updated = 'August 2026', children }) {
  return (
    <MarketingPage>
      <DocumentMeta title={title} description={description} />
      <div className="mx-auto max-w-6xl px-4 pb-24 pt-12 md:px-6 md:pt-20">
        <MarketingTitle title={title} />
        <p className="mt-4 text-neutral-600">
          Last updated {updated}. Questions? <a href={`mailto:${WAITLIST_EMAIL}`} className="font-semibold text-honey-dark underline underline-offset-4">{WAITLIST_EMAIL}</a>
        </p>
        <div className="mt-10 max-w-prose space-y-4 leading-relaxed text-neutral-700 [&_h2]:pt-6 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-ink [&_li]:pl-1 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
          {children}
        </div>
      </div>
    </MarketingPage>
  );
}
