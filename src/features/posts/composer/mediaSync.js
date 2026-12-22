import {
  addPostMedia,
  deleteUnusedStorage,
  relocateDraftMedia,
  removePostMedia,
  updatePostMedia,
} from '@/lib/posts';
import { isDraftStoragePath, unusedMediaStoragePaths } from '@/lib/postMedia';

/**
 * Make the stored media match the composer. `saved` is what the database held after
 * the last sync. Returns the new saved list plus a function that brings newer
 * composer state (the person may still be editing) up to date with ids and paths.
 */
export async function syncPostMedia(postId, media, saved) {
  const results = [];
  for (const [index, item] of media.entries()) {
    let { storage_path, public_url } = item;
    if (storage_path && isDraftStoragePath(storage_path)) {
      ({ storage_path, public_url } = await relocateDraftMedia(storage_path, postId));
    }
    let { id } = item;
    if (!id) {
      const row = await addPostMedia(postId, {
        source: item.source,
        canva_design_id: item.canva_design_id,
        storage_path,
        public_url,
        mime_type: item.mime_type,
        sort_order: index,
      });
      id = row.id;
    } else {
      const before = saved.find((row) => row.id === id);
      if (before?.storage_path !== storage_path || before?.sort_order !== index) {
        await updatePostMedia(id, { storage_path, public_url, sort_order: index });
      }
    }
    results.push({ from: item, saved: { ...item, id, storage_path, public_url, sort_order: index } });
  }

  const keep = new Set(results.map((result) => result.saved.id));
  const removed = [];
  for (const row of saved) {
    if (!keep.has(row.id)) {
      const gone = await removePostMedia(row.id, { keepStorage: true });
      if (gone) removed.push(gone);
    }
  }
  const paths = new Set(results.map((result) => result.saved.storage_path).filter(Boolean));
  await deleteUnusedStorage(unusedMediaStoragePaths(removed, paths));

  const bringUpToDate = (current) => current.map((item) => {
    const match = results.find(({ from }) => (from.id ? from.id === item.id : from.storage_path === item.storage_path && from.public_url === item.public_url));
    return match ? { ...item, id: match.saved.id, storage_path: match.saved.storage_path, public_url: match.saved.public_url } : item;
  });
  return { saved: results.map((result) => result.saved), bringUpToDate };
}
