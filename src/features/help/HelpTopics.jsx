import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { SideScroll } from '@/components/shell/SideScroll';
import { Input } from '@/components/ui/input';
import { Questions } from '@/features/marketing/Questions';
import { SUPPORT_EMAIL } from '@/lib/plans';
import { HELP_TOPICS } from './helpContent';

const textOf = (item) => [item.q, item.a, item.steps].flat(2).filter(Boolean).join(' ').toLowerCase();

/** All help on one page, with a search and links to each topic. */
export function HelpTopics() {
  const { hash } = useLocation();
  const [search, setSearch] = useState('');
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const topics = HELP_TOPICS
    .map((topic) => ({ ...topic, items: topic.items.filter((item) => words.every((word) => textOf(item).includes(word))) }))
    .filter((topic) => topic.items.length);

  return (
    <div className="grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-14">
      <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <Input type="search" aria-label="Search help" placeholder="Search help" value={search} onChange={(event) => setSearch(event.target.value)} className="h-12 text-base md:h-12" />
        <nav aria-label="Help topics" className="mt-3">
          <SideScroll wrapperClassName="-mx-4 max-w-none lg:mx-0" className="flex gap-1 px-4 lg:block lg:px-0">
            {topics.map((topic) => (
              <a key={topic.id} href={`#${topic.id}`} className="flex min-h-11 shrink-0 items-center rounded-full bg-neutral-100 px-4 font-semibold transition-colors duration-150 hover:bg-neutral-200 lg:bg-transparent lg:px-3">{topic.title}</a>
            ))}
          </SideScroll>
        </nav>
      </div>
      <div className="min-w-0 space-y-14">
        {topics.map((topic) => (
          <section key={topic.id} id={topic.id} className="scroll-mt-28">
            <h2 className="mb-4 font-display text-2xl font-semibold md:text-3xl">{topic.title}</h2>
            <Questions key={search} items={topic.items} open={words.length > 0} />
          </section>
        ))}
        <p className="text-neutral-700">
          {topics.length ? 'Not in here?' : `Nothing about "${search}" yet.`} Write to <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-honey-dark underline underline-offset-4">{SUPPORT_EMAIL}</a> and a person answers.
        </p>
      </div>
    </div>
  );
}
