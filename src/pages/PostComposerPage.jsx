import { useCallback, useState } from 'react';
import { DocumentMeta } from '@/components/DocumentMeta';
import { PostComposer } from '@/features/posts/PostComposer';
import { useClient } from '@/lib/clientContext';
import { PAGE_DESCRIPTIONS } from '@/lib/pageMeta';

export default function PostComposerPage() {
  const clientId = useClient().activeClient?.id;
  const [sheet, setSheet] = useState({ clientId, number: 0, saved: false });

  const markSaved = useCallback(() => setSheet((current) => ({ ...current, saved: true })), []);

  // A saved draft belongs to its client, so another client starts on a new sheet.
  // Words that were not saved yet come along.
  if (sheet.clientId !== clientId) {
    setSheet({ clientId, number: sheet.saved ? sheet.number + 1 : sheet.number, saved: false });
  }

  return (
    <>
      <DocumentMeta title="New post" description={PAGE_DESCRIPTIONS.newPost} />
      <PostComposer key={sheet.number} onDraftSaved={markSaved} />
    </>
  );
}
