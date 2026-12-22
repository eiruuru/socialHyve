import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { createPost, updatePost } from '@/lib/posts';
import { clearLocalDraft, writeLocalDraft } from './localDraft';
import { syncPostMedia } from './mediaSync';

const AUTOSAVE_MS = 1500;
const LOCAL_MS = 500;

const mediaMark = (media) => media.map((item) => (
  item.canva_design_id || (item.storage_path || item.public_url || '').split('/').pop()
));

/**
 * Saving for the composer. Drafts save themselves; a post that was never saved is
 * kept on this device; anything already in review or scheduled waits for a click.
 * Saves run one after another so a click never races an autosave.
 *
 * state: 'clean' | 'dirty' | 'saving' | 'saved' | 'local' | 'error'
 */
export function useComposerSave({ clientId, form, media, setMedia, postId, setPostId, buildPayload, ready, autosave, hasContent }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState('clean');
  const savedMediaRef = useRef([]);
  const baselineRef = useRef(null);
  const chainRef = useRef(Promise.resolve());
  const latest = useRef({});
  latest.current = { form, media, postId, buildPayload, clientId };

  const mark = JSON.stringify([form, mediaMark(media)]);
  const markRef = useRef(mark);
  markRef.current = mark;

  const enqueue = useCallback((job) => {
    const next = chainRef.current.catch(() => {}).then(job);
    chainRef.current = next;
    return next;
  }, []);

  /** Write the composer to the database. `overrides` sets status or approval for this save. */
  const save = useCallback((overrides) => enqueue(async () => {
    setState('saving');
    const startMark = markRef.current;
    try {
      const { postId: existingId, media: currentMedia, clientId: forClient } = latest.current;
      const payload = latest.current.buildPayload(overrides);
      let id = existingId;
      if (id) {
        await updatePost(id, payload);
      } else {
        const created = await createPost(payload);
        id = created.id;
        latest.current.postId = id;
        setPostId(id);
      }
      const { saved, bringUpToDate } = await syncPostMedia(id, currentMedia, savedMediaRef.current);
      savedMediaRef.current = saved;
      latest.current.media = bringUpToDate(latest.current.media);
      setMedia(bringUpToDate);
      baselineRef.current = startMark;
      clearLocalDraft(forClient);
      queryClient.invalidateQueries({ queryKey: ['posts'], refetchType: 'none' });
      queryClient.invalidateQueries({ queryKey: ['post', id], refetchType: 'none' });
      setState(markRef.current === startMark ? 'saved' : 'dirty');
      return id;
    } catch (err) {
      setState('error');
      throw err;
    }
  }), [enqueue, queryClient, setMedia, setPostId]);

  // What is on screen when loading finishes counts as saved.
  useEffect(() => {
    if (ready) baselineRef.current = markRef.current;
  }, [ready]);

  useEffect(() => {
    if (!ready || baselineRef.current === null || mark === baselineRef.current) return undefined;
    if (!postId) {
      if (!hasContent) return undefined;
      const timer = setTimeout(() => {
        setState(writeLocalDraft(latest.current.clientId, latest.current.form, latest.current.media) ? 'local' : 'dirty');
      }, LOCAL_MS);
      return () => clearTimeout(timer);
    }
    setState((current) => (current === 'saving' ? current : 'dirty'));
    if (!autosave) return undefined;
    const timer = setTimeout(() => { save().catch(() => {}); }, AUTOSAVE_MS);
    return () => clearTimeout(timer);
  }, [mark, ready, postId, autosave, hasContent, save]);

  const unsaved = state === 'dirty' || state === 'saving' || state === 'error';
  useEffect(() => {
    if (!unsaved) return undefined;
    const warn = (event) => { event.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  const setSavedMedia = useCallback((rows) => { savedMediaRef.current = rows; }, []);

  return { state, save, setSavedMedia };
}
