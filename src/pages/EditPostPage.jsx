import { useParams } from 'react-router-dom';
import { DocumentMeta } from '@/components/DocumentMeta';
import { PostComposer } from '@/features/posts/PostComposer';
import { PAGE_DESCRIPTIONS } from '@/lib/pageMeta';

export default function EditPostPage() {
  const { id } = useParams();
  return (
    <>
      <DocumentMeta title="Edit post" description={PAGE_DESCRIPTIONS.editPost} />
      <PostComposer key={id} editPostId={id} />
    </>
  );
}
