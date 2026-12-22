import { DocumentMeta } from '@/components/DocumentMeta';
import { AppPage, PageBand } from '@/components/shell/AppPage';
import { HelpTopics } from '@/features/help/HelpTopics';
import { PAGE_DESCRIPTIONS } from '@/lib/pageMeta';

export default function HelpPage() {
  return (
    <AppPage>
      <DocumentMeta title="Help" description={PAGE_DESCRIPTIONS.help} />
      <PageBand title="Help" subtitle="Short answers. Search, or pick a topic." />
      <HelpTopics />
    </AppPage>
  );
}
