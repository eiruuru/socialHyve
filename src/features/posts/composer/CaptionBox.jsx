import { useRef, useState } from 'react';
import { Link2, Smile, Sparkles } from 'lucide-react';
import { Menu } from '@/components/shell/Menu';
import { Textarea } from '@/components/ui/textarea';
import { useClient } from '@/lib/clientContext';
import { extractUrls, isShortLink, shortenUrlsInCaption } from '@/lib/shortLinks';
import { invokeFunction } from '@/lib/supabaseFunctions';
import { showToast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { toolButtonClass } from './composerStyles';
import { CaptionIdeas } from './CaptionIdeas';
import { HashtagMenu } from './HashtagMenu';

const EMOJIS = [...'😀😂🥰😍🔥✨💯👏🙌💪🎉💛💙💚⭐📸📍🌟🌸🍕🍞🎵📣✅👉👀💡🚀🎯💼📅🤝🙏💬📝🎁🏆🌈🌿🌊💐🍰🥳😊🤩😎🫶💫🥐🧁'];

/** The caption with its helpers. `limit` is the smallest limit among the chosen platforms. */
export function CaptionBox({ id, value, onChange, limit, platform, clientId, context, postId, minRows = 7 }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(null);
  const [ideas, setIdeas] = useState(null);
  const { clients } = useClient();
  const hasVoice = !!clients.find((client) => client.id === clientId)?.settings?.voice;
  const left = limit - value.length;
  const hasLongLinks = extractUrls(value).some((url) => !isShortLink(url));

  const insert = (text) => {
    const box = ref.current;
    const start = box?.selectionStart ?? value.length;
    const end = box?.selectionEnd ?? value.length;
    onChange(value.slice(0, start) + text + value.slice(end));
    window.requestAnimationFrame(() => {
      box?.focus();
      box?.setSelectionRange(start + text.length, start + text.length);
    });
  };

  const run = async (name, action, failTitle) => {
    setBusy(name);
    try {
      await action();
    } catch (err) {
      showToast({ title: failTitle, description: /OPENAI/.test(err.message) ? 'AI captions are not set up yet.' : err.message, variant: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const askAi = ({ length, note } = {}) => {
    const previous = ideas || [];
    if (!ideas) setIdeas([]);
    return run('ai', async () => {
      try {
        const data = await invokeFunction('generateCaption', { platform, baseCaption: value, clientId, length, note, previous, ...context });
        setIdeas(data?.captions || [data?.caption].filter(Boolean));
      } catch (err) {
        if (!previous.length) setIdeas(null);
        throw err;
      }
    }, 'Could not write captions');
  };

  const pick = (idea) => {
    const before = value;
    onChange(idea);
    setIdeas(null);
    if (before.trim()) {
      showToast({ title: 'Caption replaced', variant: 'success', duration: 8000, actions: [{ label: 'Put mine back', onClick: () => onChange(before) }] });
    }
  };

  return (
    <div className="rounded-[16px] border border-neutral-300 bg-white focus-within:border-ink">
      <Textarea
        ref={ref}
        id={id}
        rows={minRows}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="What do you want to say?"
        className="resize-y rounded-b-none rounded-t-[15px] border-0 px-4 py-3 text-base leading-relaxed focus-visible:ring-0 md:text-[15px]"
      />
      <div className="flex flex-wrap items-center gap-0.5 border-t border-neutral-200 px-2 py-1.5">
        <button type="button" className={toolButtonClass} onClick={() => askAi()} disabled={!!busy}>
          <Sparkles className="h-4 w-4" aria-hidden /> {busy === 'ai' ? 'Writing…' : value.trim() ? 'Rewrite' : 'Write for me'}
        </button>
        <HashtagMenu clientId={clientId} text={value} onInsert={(tags) => onChange(value.trim() ? `${value.trimEnd()}\n\n${tags}` : tags)} />
        <Menu
          label="Emoji"
          panelClassName="w-72"
          trigger={(props) => <button {...props} className={toolButtonClass}><Smile className="h-4 w-4" aria-hidden /> Emoji</button>}
        >
          {(close) => (
            <div className="grid grid-cols-7">
              {EMOJIS.map((emoji) => (
                <button key={emoji} type="button" className="flex h-10 items-center justify-center rounded-[10px] text-xl hover:bg-neutral-100" onClick={() => { insert(emoji); close(); }}>{emoji}</button>
              ))}
            </div>
          )}
        </Menu>
        {hasLongLinks ? (
          <button
            type="button"
            className={toolButtonClass}
            disabled={!!busy}
            onClick={() => run('links', async () => onChange(await shortenUrlsInCaption(value, { postId })), 'Could not shorten the links')}
          >
            <Link2 className="h-4 w-4" aria-hidden /> {busy === 'links' ? 'Shortening…' : 'Shorten links'}
          </button>
        ) : null}
        <span className={cn('ml-auto px-2 font-mono text-xs', left < 0 ? 'font-semibold text-rust' : left < limit * 0.1 ? 'text-honey-dark' : 'text-neutral-500')}>
          {left < 0 ? `${-left} too many` : `${value.length} / ${limit.toLocaleString()}`}
        </span>
      </div>
      {ideas ? <CaptionIdeas ideas={ideas} busy={busy === 'ai'} clientId={clientId} hasVoice={hasVoice} onAsk={askAi} onPick={pick} onClose={() => setIdeas(null)} /> : null}
    </div>
  );
}
