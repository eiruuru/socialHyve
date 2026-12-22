import { postTitle } from '@/features/posts/postStage';

const NAMES = { facebook: 'Facebook', instagram: 'Instagram' };

/** Links to the post where it lives. */
export function PlatformLinks({ post }) {
  const links = (post.post_results || []).filter((row) => row.permalink);
  if (!links.length) return null;
  return (
    <p className="flex gap-4 text-sm print:hidden">
      {links.map((row) => (
        <a key={row.platform} href={row.permalink} target="_blank" rel="noopener noreferrer" aria-label={`Open ${postTitle(post, 40)} on ${NAMES[row.platform]}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 md:min-h-8">
          {NAMES[row.platform]}
        </a>
      ))}
    </p>
  );
}
