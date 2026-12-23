import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, CalendarDays, ChartNoAxesColumn, Columns3, House, Plus, Search, Settings, Upload, Users } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { DialogContent, DialogRoot, DialogTitle } from '@/components/ui/dialog';
import { HexAvatar } from '@/components/brand/HexAvatar';
import { PostImage } from '@/features/posts/PostImage';
import { StageChip } from '@/features/posts/StageChip';
import { getPostStage, postTitle } from '@/features/posts/postStage';
import { useClient } from '@/lib/clientContext';
import { useAllPosts } from '@/lib/useAllPosts';
import { cn } from '@/lib/utils';

const PAGES = [
  { label: 'New post', to: '/app/posts/new', icon: Plus },
  { label: 'Home', to: '/app/home', icon: House },
  { label: 'Calendar', to: '/app/calendar', icon: CalendarDays },
  { label: 'Board', to: '/app/queue', icon: Columns3 },
  { label: 'Results', to: '/app/results', icon: ChartNoAxesColumn },
  { label: 'Import posts from CSV', to: '/app/posts/import', icon: Upload },
  { label: 'Clients', to: '/app/clients', icon: Building2 },
  { label: 'People', to: '/app/people', icon: Users },
  { label: 'Settings', to: '/app/settings/account', icon: Settings },
];

function matches(text, query) {
  return (text || '').toLowerCase().includes(query);
}

/** Jump to a post, a client or a page from anywhere (Ctrl or Cmd + K). */
export function QuickSearch() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { clients, setActiveClient } = useClient();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [index, setIndex] = useState(0);
  const { data: posts = [] } = useAllPosts({ enabled: open });

  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!open) setText('');
    setIndex(0);
  }, [open]);

  const results = useMemo(() => {
    const query = text.trim().toLowerCase();
    const clientNames = new Map(clients.map((client) => [client.id, client.name]));
    const pageItems = PAGES.filter((page) => !query || matches(page.label, query))
      .map((page) => ({ kind: 'page', key: page.to, ...page }));
    if (!query) return pageItems;

    const clientItems = clients.filter((client) => matches(client.name, query))
      .map((client) => ({ kind: 'client', key: client.id, label: client.name, client }));
    const postItems = posts
      .filter((post) => matches(post.internal_name, query) || matches(post.caption, query) || matches(post.label, query))
      .slice(0, 8)
      .map((post) => ({ kind: 'post', key: post.id, label: postTitle(post, 60), post, clientName: clientNames.get(post.client_id) }));
    return [...postItems, ...clientItems, ...pageItems];
  }, [clients, posts, text]);

  const choose = (item) => {
    if (!item) return;
    setOpen(false);
    if (item.kind === 'client') {
      setActiveClient(item.client);
      queryClient.invalidateQueries();
      navigate('/app/calendar');
      return;
    }
    navigate(item.kind === 'post' ? `/app/posts/${item.post.id}` : item.to);
  };

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setIndex((current) => (current + step + results.length) % Math.max(results.length, 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      choose(results[index]);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search posts, clients and pages"
        className="flex h-11 w-11 shrink-0 items-center justify-center gap-2.5 rounded-full border border-neutral-200 bg-white text-sm text-neutral-500 transition-colors hover:border-ink lg:w-72 lg:justify-start lg:px-4"
      >
        <Search className="h-4 w-4" aria-hidden />
        <span className="hidden lg:inline">Search posts and clients</span>
        <kbd className="ml-auto hidden rounded-md border border-neutral-200 px-1.5 font-mono text-xs lg:inline">
          {/Mac/.test(window.navigator.platform) ? '⌘K' : 'Ctrl K'}
        </kbd>
      </button>
      <DialogRoot open={open} onOpenChange={setOpen}>
        <DialogContent aria-describedby={undefined} className="top-[12dvh] max-h-[76dvh] max-w-xl translate-y-0 p-0">
          <DialogTitle className="sr-only">Search</DialogTitle>
          <div className="flex items-center gap-3 border-b border-neutral-200 px-5 pr-14">
            <Search className="h-4 w-4 shrink-0 text-neutral-500" aria-hidden />
            <input
              autoFocus
              value={text}
              onChange={(event) => { setText(event.target.value); setIndex(0); }}
              onKeyDown={onKeyDown}
              placeholder="A post, a client or a page"
              aria-label="Search"
              className="h-14 w-full bg-transparent text-base placeholder:text-neutral-500 focus:outline-none"
              style={{ outline: 'none' }}
            />
          </div>
          <div className="p-2">
            {results.length === 0 ? (
              <p className="px-3 py-8 text-center text-sm text-neutral-500">Nothing matches that. Try a word from the caption.</p>
            ) : results.map((item, i) => (
              <button
                key={`${item.kind}-${item.key}`}
                type="button"
                onClick={() => choose(item)}
                onMouseMove={() => setIndex(i)}
                className={cn('flex min-h-12 w-full items-center gap-3 rounded-[12px] px-3 py-2 text-left text-sm', i === index && 'bg-neutral-100')}
              >
                {item.kind === 'post' ? <PostImage post={item.post} showCount={false} className="h-10 w-10 shrink-0 rounded-[10px]" /> : null}
                {item.kind === 'client' ? <HexAvatar name={item.label} size={30} /> : null}
                {item.kind === 'page' ? <item.icon className="mx-1.5 h-4 w-4 shrink-0 text-neutral-500" aria-hidden /> : null}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{item.label}</span>
                  {item.clientName ? <span className="block truncate text-xs text-neutral-500">{item.clientName}</span> : null}
                </span>
                {item.kind === 'post' ? <StageChip stage={getPostStage(item.post)} /> : null}
              </button>
            ))}
          </div>
        </DialogContent>
      </DialogRoot>
    </>
  );
}
