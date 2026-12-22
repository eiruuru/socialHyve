import { DocumentMeta } from '@/components/DocumentMeta';
import { HelpTopics } from '@/features/help/HelpTopics';
import { MarketingPage, MarketingTitle } from '@/features/marketing/MarketingNav';
import { PAGE_DESCRIPTIONS } from '@/lib/pageMeta';

export default function FaqPage() {
  return (
    <MarketingPage>
      <DocumentMeta title="Help" description={PAGE_DESCRIPTIONS.faq} />
      <div className="mx-auto max-w-6xl px-4 pb-24 pt-12 md:px-6 md:pt-20">
        <MarketingTitle title="How do I…">Short answers to the things people ask.</MarketingTitle>
        <div className="mt-12"><HelpTopics /></div>
      </div>
    </MarketingPage>
  );
}
