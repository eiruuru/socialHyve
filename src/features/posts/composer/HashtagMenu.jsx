import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Hash, X } from 'lucide-react';
import { Menu, menuItemClass } from '@/components/shell/Menu';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { deleteHashtagSet, findHashtags, listHashtagSets, saveHashtagSet } from '@/lib/hashtagSets';
import { showToast } from '@/lib/toast';
import { toolButtonClass } from './composerStyles';

/** Saved groups of hashtags for this client: pick one to add it, or keep the ones just typed. */
export function HashtagMenu({ clientId, text, onInsert }) {
  const queryClient = useQueryClient();
  const queryKey = ['hashtag-sets', clientId];
  const [name, setName] = useState('');
  const { data: sets } = useQuery({ queryKey, queryFn: () => listHashtagSets(clientId), enabled: !!clientId });
  if (!sets) return null;

  const typed = findHashtags(text);
  const change = async (action) => {
    try {
      await action();
      setName('');
      queryClient.invalidateQueries({ queryKey });
    } catch (err) {
      showToast({ title: 'That did not save', description: err.message, variant: 'error' });
    }
  };

  return (
    <Menu
      label="Hashtag sets"
      panelClassName="w-72"
      trigger={(props) => <button {...props} className={toolButtonClass}><Hash className="h-4 w-4" aria-hidden /> Hashtags</button>}
    >
      {(close) => (
        <>
          {sets.length ? sets.map((set) => (
            <div key={set.id} className="flex items-center">
              <button type="button" className={`${menuItemClass} min-w-0 flex-1`} onClick={() => { onInsert(set.tags); close(); }}>
                <span className="min-w-0">
                  <span className="block">{set.name}</span>
                  <span className="block truncate text-xs font-normal text-neutral-500">{set.tags}</span>
                </span>
              </button>
              <button
                type="button"
                aria-label={`Delete ${set.name}`}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100 hover:text-ink"
                onClick={() => change(() => deleteHashtagSet(set.id))}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )) : <p className="px-3 py-2 text-sm text-neutral-500">No saved sets for this client yet.</p>}
          <form
            className="mt-1 border-t border-neutral-200 p-2"
            onSubmit={(event) => {
              event.preventDefault();
              change(() => saveHashtagSet({ clientId, name: name.trim(), tags: typed }));
            }}
          >
            {typed ? (
              <>
                <p className="mb-2 line-clamp-2 text-xs text-neutral-500">Save {typed}</p>
                <div className="flex gap-2">
                  <Input aria-label="Name for this set" placeholder="Name, like Weekend" maxLength={60} value={name} onChange={(event) => setName(event.target.value)} />
                  <Button size="sm" variant="dark" type="submit" disabled={!name.trim()}>Save</Button>
                </div>
              </>
            ) : <p className="px-1 text-xs text-neutral-500">Type hashtags in the caption and you can save them here.</p>}
          </form>
        </>
      )}
    </Menu>
  );
}
