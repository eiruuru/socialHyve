import { useState } from 'react';
import { SideScroll } from '@/components/shell/SideScroll';
import { cn } from '@/lib/utils';
import { artUrl, VOICES } from './sampleBrands';

/** Same job, three clients, three ways of talking. */
export function VoicePicker() {
  const [index, setIndex] = useState(0);
  const brand = VOICES[index];
  return (
    <div>
      <SideScroll role="group" aria-label="Pick a client" wrapperClassName="-mx-4 max-w-none md:mx-0" className="flex gap-2 px-4 md:px-0">
        {VOICES.map((item, position) => (
          <button
            key={item.name}
            type="button"
            aria-pressed={index === position}
            onClick={() => setIndex(position)}
            className={cn('flex h-12 shrink-0 items-center gap-2.5 rounded-full pl-1.5 pr-5 font-semibold transition-colors duration-150', index === position ? 'bg-honey text-ink' : 'bg-white/10 hover:bg-white/20')}
          >
            <img src={artUrl(item.art)} alt="" className="h-9 w-9 rounded-full object-cover" />
            {item.name}
          </button>
        ))}
      </SideScroll>
      <div key={brand.name} aria-live="polite" className="mt-6 grid animate-page-in gap-4 motion-reduce:animate-none lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:gap-6">
        <div className="rounded-[20px] border border-white/20 p-6">
          <p className="text-sm text-white/75">What you wrote down once</p>
          <p className="mt-3 font-display text-2xl font-medium leading-snug">{brand.voice}</p>
        </div>
        <ul className="space-y-3" aria-label="Three captions to pick from">
          {brand.captions.map((caption) => <li key={caption} className="rounded-[20px] bg-white px-5 py-4 text-lg text-ink">{caption}</li>)}
        </ul>
      </div>
    </div>
  );
}
