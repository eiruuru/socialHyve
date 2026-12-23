import { Link } from 'react-router-dom';
import { PostImage } from '@/features/posts/PostImage';
import { postTitle } from '@/features/posts/postStage';
import { sortPosts } from '@/lib/resultNumbers';
import { monthDay } from './monthDay';
import { PlatformLinks } from './PlatformLinks';

const NUMBERS = [['reach', 'Reach'], ['likes', 'Likes'], ['comments', 'Comments'], ['shares', 'Shares']];

/** Every post of the month with its numbers. The bar compares it with the best one. */
export function PostNumbers({ posts, by = 'best', timeZone, linkToApp = false }) {
  const measure = posts.some((post) => post.totals.reach != null) ? 'reach' : 'likes';
  const barKey = NUMBERS.some(([key]) => key === by) ? by : measure;
  const top = Math.max(1, ...posts.map((post) => post.totals[barKey] || 0));
  const shown = NUMBERS.filter(([key]) => posts.some((post) => post.totals[key] != null));

  return (
    <ol className="divide-y divide-neutral-200 border-y border-neutral-200">
      {sortPosts(posts, by).map((post) => {
        const title = postTitle(post, 90);
        return (
          <li key={post.id} className="grid grid-cols-[64px_minmax(0,1fr)] gap-x-4 gap-y-3 py-4 md:grid-cols-[72px_minmax(0,1fr)_auto] md:items-center md:gap-x-6 print:break-inside-avoid">
            <PostImage post={post} className="aspect-square w-full rounded-[12px]" showCount={false} />
            <div className="min-w-0">
              <h3 className="truncate font-semibold">
                {linkToApp ? <Link to={`/app/posts/${post.id}`} className="underline-offset-4 hover:underline">{title}</Link> : title}
              </h3>
              <div className="flex flex-wrap items-center gap-x-4">
                <p className="text-sm text-neutral-600">{monthDay(post.published_at, timeZone)}</p>
                <PlatformLinks post={post} />
              </div>
              <div className="mt-2 h-1.5 max-w-md overflow-hidden rounded-full bg-neutral-100" aria-hidden>
                <div className="h-full rounded-full bg-honey" style={{ width: `${((post.totals[barKey] || 0) / top) * 100}%` }} />
              </div>
            </div>
            <dl className="col-span-2 grid grid-flow-col auto-cols-fr gap-3 md:col-span-1 md:auto-cols-[84px] md:text-right">
              {shown.map(([key, label]) => (
                <div key={key} className="flex flex-col-reverse">
                  <dt className="text-sm text-neutral-600">{label}</dt>
                  <dd className="font-mono text-lg font-medium">{post.totals[key]?.toLocaleString('en') ?? <span aria-label="Not known">–</span>}</dd>
                </div>
              ))}
            </dl>
          </li>
        );
      })}
    </ol>
  );
}

export function ReachNote({ posts }) {
  if (!posts.some((post) => post.totals.reach != null)) return null;
  return <p className="text-sm text-neutral-600">Reach is added up per post and platform, so a person who saw two posts counts twice. Only posts made with socialHyve are in here.</p>;
}
