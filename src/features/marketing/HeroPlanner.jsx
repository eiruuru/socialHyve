import { useState } from 'react';
import { Check } from 'lucide-react';
import { HexAvatar } from '@/components/brand/HexAvatar';
import { SideScroll } from '@/components/shell/SideScroll';
import { cn } from '@/lib/utils';
import { artUrl, HERO_WEEK } from './sampleBrands';

const WAITING = HERO_WEEK.filter((post) => !post.approved);

function PlannerCard({ post, approved }) {
  return (
    <div className="overflow-hidden rounded-[16px] bg-white">
      <img src={artUrl(post.art)} alt="" className="aspect-square w-full object-cover" />
      <div className="p-2.5 lg:p-3">
        <p className="truncate text-sm font-semibold">{post.title}</p>
        <p className="font-mono text-xs text-neutral-500">{post.time}</p>
        <p className={cn('mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold transition-colors duration-300', approved ? 'bg-moss-pale text-moss' : 'bg-honey-light text-honey-dark')}>
          {approved ? <Check className="h-3 w-3" strokeWidth={3} aria-hidden /> : null}
          {approved ? 'Approved' : 'Waiting'}
        </p>
      </div>
    </div>
  );
}

/**
 * The week on your side, the phone on the client's. Approving on the phone
 * changes the week, which is the whole product in one tap.
 */
export function HeroPlanner() {
  const [approved, setApproved] = useState([]);
  const next = WAITING.find((post) => !approved.includes(post.id));
  const isApproved = (post) => post.approved || approved.includes(post.id);

  return (
    <div className="relative rounded-[28px] bg-ink p-4 text-white md:p-6 lg:pr-[22rem]">
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="flex items-center gap-2.5 font-display text-lg font-semibold"><HexAvatar name="Tidal Coffee" size={34} /> Tidal Coffee</p>
        <p className="text-sm text-white/75">5 to 9 January</p>
      </div>
      <SideScroll wrapperClassName="-mx-4 max-w-none md:mx-0" className="px-4 md:px-0">
        <ul className="grid min-w-[620px] grid-cols-5 gap-2 text-ink md:min-w-0 lg:gap-3" aria-label="A week of planned posts">
          {HERO_WEEK.map((post) => (
            <li key={post.id}>
              <p className="mb-2 flex items-baseline gap-1.5 text-white"><span className="text-sm text-white/75">{post.day}</span><span className="font-display font-semibold">{post.date}</span></p>
              <PlannerCard post={post} approved={isApproved(post)} />
            </li>
          ))}
        </ul>
      </SideScroll>
      <p className="mt-5 hidden max-w-md text-white/75 lg:block">
        {next ? 'You are looking at your calendar. The phone is your client\'s. Approve a post there and watch it change here.' : 'That is a whole week signed off, and nobody had to log in.'}
      </p>

      <div className="mx-auto mt-6 w-full max-w-[290px] rounded-[36px] border-[6px] border-[#3d3738] bg-paper p-3.5 text-ink lg:absolute lg:-bottom-12 lg:right-8 lg:mt-0">
        <div aria-live="polite">
          {next ? (
            <div key={next.id} className="animate-page-in motion-reduce:animate-none">
              <p className="px-1 pb-2.5 font-display text-lg font-semibold leading-tight">{WAITING.length - approved.length === 1 ? 'One post for you to look at' : `${WAITING.length - approved.length} posts for you to look at`}</p>
              <img src={artUrl(next.art)} alt="" className="aspect-square w-full rounded-[18px] object-cover" />
              <p className="px-1 py-3 text-sm leading-relaxed">{next.caption}</p>
              <button type="button" onClick={() => setApproved([...approved, next.id])} className="h-12 w-full rounded-full bg-honey font-semibold transition-colors duration-150 hover:bg-honey/80">
                Approve
              </button>
            </div>
          ) : (
            <div className="animate-page-in px-2 py-14 text-center motion-reduce:animate-none">
              <span className="mx-auto flex h-16 w-14 items-center justify-center bg-honey [clip-path:polygon(50%_0,100%_25%,100%_75%,50%_100%,0_75%,0_25%)]"><Check className="h-7 w-7" strokeWidth={3} aria-hidden /></span>
              <p className="mt-5 font-display text-2xl font-semibold leading-tight">All done, thank you</p>
              <p className="mt-2 text-sm text-neutral-600">The team knows, and the week goes out on its own.</p>
              <button type="button" onClick={() => setApproved([])} className="mt-5 min-h-11 px-3 text-sm font-semibold text-honey-dark underline underline-offset-4">Play it again</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
