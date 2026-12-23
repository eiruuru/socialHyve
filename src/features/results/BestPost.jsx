import { PostImage } from '@/features/posts/PostImage';
import { monthDay } from './monthDay';
import { PlatformLinks } from './PlatformLinks';

const FACTS = [['reach', 'people reached'], ['likes', 'likes'], ['comments', 'comments'], ['shares', 'shares'], ['saves', 'saves']];

/** The post of the month, large, with what people did with it. */
export function BestPost({ post, timeZone }) {
  const facts = FACTS.filter(([key]) => post.totals[key] > 0);
  return (
    <section aria-labelledby="best-post" className="grid overflow-hidden rounded-[24px] bg-honey text-ink md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] print:break-inside-avoid">
      <PostImage post={post} className="aspect-square w-full" />
      <div className="flex flex-col p-6 md:p-9">
        <h2 id="best-post" className="font-display text-2xl font-semibold md:text-3xl">This one did best</h2>
        <p className="mt-3 line-clamp-5 whitespace-pre-line text-lg">{post.caption || post.internal_name}</p>
        <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3 md:mt-auto md:pt-8">
          {facts.map(([key, label]) => (
            <div key={key} className="flex flex-col-reverse">
              <dt className="text-sm">{label}</dt>
              <dd className="font-display text-3xl font-bold">{post.totals[key].toLocaleString('en')}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm">{monthDay(post.published_at, timeZone)}</p>
          <PlatformLinks post={post} />
        </div>
      </div>
    </section>
  );
}
