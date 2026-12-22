import { useState } from 'react';
import { X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

/** Three captions to pick from. Nothing in the post changes until one is picked. */
export function CaptionIdeas({ ideas, busy, clientId, hasVoice, onAsk, onPick, onClose }) {
  const [note, setNote] = useState('');
  return (
    <section aria-label="Caption ideas" aria-busy={busy} className="rounded-b-[15px] border-t border-neutral-200 bg-neutral-50 p-3 md:p-4">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 className="font-display text-lg font-semibold">{busy ? 'Writing…' : 'Pick one'}</h3>
        <button type="button" onClick={onClose} aria-label="Close the ideas" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-neutral-100"><X className="h-4 w-4" aria-hidden /></button>
      </div>
      <ul className="space-y-2">
        {ideas.map((idea) => (
          <li key={idea}>
            <button
              type="button"
              disabled={busy}
              onClick={() => onPick(idea)}
              className="block w-full whitespace-pre-wrap rounded-[14px] border border-neutral-200 bg-white px-4 py-3 text-left leading-relaxed transition-colors hover:border-ink disabled:opacity-50"
            >
              {idea}
            </button>
          </li>
        ))}
        {!ideas.length ? [0, 1, 2].map((item) => <li key={item} className="h-20 rounded-[14px] bg-neutral-100" aria-hidden />) : null}
      </ul>
      {ideas.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="outline" type="button" disabled={busy} onClick={() => onAsk({ length: 'shorter', note })}>Shorter</Button>
          <Button size="sm" variant="outline" type="button" disabled={busy} onClick={() => onAsk({ length: 'longer', note })}>Longer</Button>
          <Button size="sm" variant="outline" type="button" disabled={busy} onClick={() => onAsk({ note })}>Three new ones</Button>
          <Input
            aria-label="Anything to add or change?"
            placeholder="Anything to add? Free parking, open until 9…"
            maxLength={300}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              if (!busy) onAsk({ note });
            }}
            className="min-w-0 flex-1 basis-56"
          />
        </div>
      ) : null}
      {!hasVoice && clientId ? (
        <p className="mt-3 text-sm text-neutral-600">
          These sound better once you write down <Link to={`/app/clients/${clientId}`} target="_blank" className="font-semibold text-honey-dark underline underline-offset-4">how this client talks</Link>.
        </p>
      ) : null}
    </section>
  );
}
