import { Play, Type } from 'lucide-react';
import { PostMediaThumb } from '@/features/posts/PostMediaThumb';
import { isVideo, normalizeMediaList } from '@/features/posts/previews/mediaUtils';
import { cn } from '@/lib/utils';

function CaptionTile({ post, className }) {
  return (
    <div className={cn('flex h-full w-full flex-col justify-between bg-neutral-100 p-2.5 text-neutral-500', className)}>
      <Type className="h-4 w-4" aria-hidden />
      <p className="line-clamp-3 text-xs font-medium leading-snug">{post.caption || post.internal_name || 'Nothing written yet'}</p>
    </div>
  );
}

/** The post's first picture or video, or its words when it has none. */
export function PostImage({ post, className, showCount = true }) {
  const media = normalizeMediaList(post.post_media || []);
  const first = media[0];
  const hasMedia = first?.public_url || first?.storage_path;

  return (
    <div className={cn('relative overflow-hidden bg-neutral-100', className)}>
      {hasMedia ? (
        <PostMediaThumb item={first} className="h-full w-full object-cover" placeholder={<CaptionTile post={post} />} />
      ) : (
        <CaptionTile post={post} />
      )}
      {hasMedia && isVideo(first.mime_type) ? (
        <span className="absolute bottom-1.5 left-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-ink/80 text-white">
          <Play className="h-3 w-3 fill-current" aria-label="Video" />
        </span>
      ) : null}
      {showCount && media.length > 1 ? (
        <span className="absolute right-1.5 top-1.5 rounded-full bg-ink/80 px-1.5 font-mono text-xs text-white">{media.length}</span>
      ) : null}
    </div>
  );
}
