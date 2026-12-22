import { AppPage, PageBand } from '@/components/shell/AppPage';
import { FaqContent } from '@/features/help/FaqContent';
import { DocumentMeta } from '@/components/DocumentMeta';
import { PAGE_DESCRIPTIONS } from '@/lib/pageMeta';

export default function HelpPage() {
  return (
    <AppPage>
      <DocumentMeta title="Help" description={PAGE_DESCRIPTIONS.help} />
      <PageBand title="Help" subtitle="Short answers and step by step guides. Pick a topic." />

      <FaqContent />
    </AppPage>
  );
}
