import { comparison } from '@/lib/resultNumbers';

const format = (value) => value.toLocaleString('en');

function Figure({ value, one, many }) {
  return <span className="text-honey">{format(value)}{one ? ` ${value === 1 ? one : many}` : ''}</span>;
}

/** The month as a sentence, for on the dark band. */
export function MonthInWords({ summary, month, timeZone }) {
  const { posts, known, totals } = summary;
  const compared = comparison(summary, month, timeZone);
  return (
    <>
      <p className="max-w-4xl text-balance font-display text-2xl font-semibold leading-snug md:text-4xl md:leading-tight">
        {posts.length === 1 ? 'One post' : `${posts.length} posts`}
        {totals.reach != null ? <> reached <Figure value={totals.reach} /></> : ' went out'}
        {known ? <>{totals.reach != null ? ', with ' : ' and got '}<Figure value={totals.likes || 0} one="like" many="likes" /> and <Figure value={totals.comments || 0} one="comment" many="comments" /></> : null}.
      </p>
      {compared ? <p className="mt-3 text-white/75">{compared}</p> : null}
    </>
  );
}
