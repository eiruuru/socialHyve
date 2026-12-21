// Coded planner view for the landing hero. Sample brand and posts only.
const days = [
  { d: 'Mon', posts: [{ t: 'New year drop: linen sets', s: 'Approved · 9:00', tone: 'ok', c: '#F6D7D1' }] },
  { d: 'Tue', posts: [{ t: 'Behind the seams reel', s: 'Waiting for client', tone: 'wait', c: '#FEF0C7' }] },
  { d: 'Wed', posts: [{ t: 'Styling tips carousel', s: 'Approved · 18:00', tone: 'ok', c: '#DCE7EC' }, { t: 'Story poll', s: 'Draft', tone: 'draft', c: '#F6D7D1' }] },
  { d: 'Thu', posts: [{ t: 'Customer photo feature', s: 'Waiting for client', tone: 'wait', c: '#F6D7D1' }] },
  { d: 'Fri', posts: [{ t: 'Weekend sale teaser', s: 'Approved · 12:00', tone: 'ok', c: '#FEF0C7' }] },
];
const toneClass = {
  ok: 'text-status-approved',
  wait: 'text-[var(--coral)]',
  draft: 'text-neutral-500',
};

export function PlannerPreview() {
  return (
    <div className="overflow-hidden rounded-[14px] border border-neutral-200 bg-white shadow-hyve-lg" role="img" aria-label="Example socialHyve weekly planner">
      <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3">
        <span className="font-display font-semibold">Linen &amp; Co · Week of Jan 5</span>
        <span className="rounded-full bg-honey px-3 py-1 text-xs font-semibold text-ink">New post</span>
      </div>
      <div className="grid grid-cols-3 gap-2 p-3 sm:grid-cols-5">
        {days.map(({ d, posts }, i) => (
          <div key={d} className={`min-w-0 ${i > 2 ? 'hidden sm:block' : ''}`}>
            <p className="mb-2 text-xs font-medium text-neutral-500">{d}</p>
            <div className="space-y-2">
              {posts.map((p) => (
                <div key={p.t} className={`rounded-[10px] border p-2 ${p.tone === 'wait' ? 'border-[var(--coral)]/40' : 'border-neutral-200'}`}>
                  <div className="mb-2 h-12 rounded-[6px]" style={{ background: p.c }} />
                  <p className="text-xs font-semibold leading-snug">{p.t}</p>
                  <p className={`mt-1 text-[12px] font-medium ${toneClass[p.tone]}`}>{p.s}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
