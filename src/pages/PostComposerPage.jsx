import { DocumentMeta } from '@/components/DocumentMeta';
import { PostComposer } from '@/features/posts/PostComposer';
import { PAGE_DESCRIPTIONS } from '@/lib/pageMeta';

export default function PostComposerPage() {
  return (
    <>
      <DocumentMeta title="New post" description={PAGE_DESCRIPTIONS.newPost} />
      <PostComposer />
    </>
  );
}
