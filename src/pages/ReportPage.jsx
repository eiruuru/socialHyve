import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { HexOutlines } from '@/components/brand/HexOutlines';
import { Logo } from '@/components/brand/Logo';
import { useDocumentMeta } from '@/components/DocumentMeta';
import { Button } from '@/components/ui/button';
import { BestPost } from '@/features/results/BestPost';
import { MonthInWords } from '@/features/results/MonthInWords';
import { PostNumbers, ReachNote } from '@/features/results/PostNumbers';
import { PAGE_DESCRIPTIONS } from '@/lib/pageMeta';
import { monthName, summarizeMonth } from '@/lib/resultNumbers';
import { invokeFunction } from '@/lib/supabaseFunctions';

/** The monthly report a client opens from a link, on screen or as a PDF. */
export default function ReportPage() {
  const { token } = useParams();
  const { data, isLoading, error } = useQuery({ queryKey: ['report', token], queryFn: () => invokeFunction('reportByToken', { token }), retry: false, staleTime: Infinity });
  useDocumentMeta({ title: data ? `${monthName(data.month)} for ${data.client}` : 'Monthly report', description: PAGE_DESCRIPTIONS.report, noIndex: true });
  const summary = data ? summarizeMonth(data.posts, data.month, data.timeZone) : null;

  return (
    <div className="min-h-dvh bg-paper pb-16 [print-color-adjust:exact] print:pb-0">
      <header className="relative overflow-hidden bg-ink text-white">
        <HexOutlines className="absolute -right-10 -top-16 hidden h-72 w-72 md:block print:hidden" />
        <div className="relative mx-auto max-w-5xl px-5 pb-10 pt-safe md:px-8 md:pb-14">
          <div className="pt-6 md:pt-10"><Logo variant="dark" /></div>
          <h1 className="mt-10 text-balance font-display text-4xl font-bold leading-[1.05] tracking-tight md:mt-16 md:text-6xl">
            {isLoading ? 'Getting your report…' : error ? 'This report is not here' : `${monthName(data.month, { year: false })} for ${data.client}`}
          </h1>
          {error ? <p className="mt-4 text-lg text-white/75">{error.message} Ask the person who sent it for a new link.</p> : null}
          {summary ? (
            <div className="mt-6 md:mt-8">
              {summary.posts.length ? <MonthInWords summary={summary} month={data.month} timeZone={data.timeZone} /> : <p className="text-lg text-white/75">Nothing went out this month.</p>}
              <Button variant="outline-light" className="mt-6 print:hidden" onClick={() => window.print()}>Save as PDF</Button>
            </div>
          ) : null}
        </div>
      </header>
      {summary ? (
        <main className="mx-auto max-w-5xl space-y-10 px-5 pt-8 md:px-8 md:pt-12">
          {data.note ? (
            <section aria-label="A note from your team">
              <p className="max-w-prose whitespace-pre-line text-lg leading-relaxed md:text-xl">{data.note}</p>
              {data.from ? <p className="mt-3 font-semibold">{data.from}</p> : null}
            </section>
          ) : null}
          {summary.best && summary.posts.length > 1 ? <BestPost post={summary.best} timeZone={data.timeZone} /> : null}
          {summary.posts.length ? (
            <section aria-labelledby="all-posts">
              <h2 id="all-posts" className="mb-4 break-after-avoid font-display text-2xl font-semibold md:text-3xl">Everything that went out</h2>
              <PostNumbers posts={summary.posts} timeZone={data.timeZone} />
            </section>
          ) : null}
          <ReachNote posts={summary.posts} />
        </main>
      ) : null}
    </div>
  );
}
