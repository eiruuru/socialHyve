import { useState } from 'react';
import { ChevronLeft, ChevronRight, ImagePlus, X } from 'lucide-react';
import { CanvaDesignPicker } from '@/features/integrations/canva/CanvaDesignPicker';
import { MAX_CAROUSEL_ITEMS, mediaItemKey, reorderMedia } from '@/features/posts/previews/mediaUtils';
import { PostMediaThumb } from '@/features/posts/PostMediaThumb';
import { uploadDraftMediaFile } from '@/lib/posts';
import { cn } from '@/lib/utils';

const tileButton = 'flex h-9 w-9 items-center justify-center rounded-full bg-ink/80 text-white hover:bg-ink disabled:invisible';

/** Photos and videos as tiles: drop files anywhere on the row, move them with the arrows. */
export function MediaTiles({ media, setMedia, showCanva, postId }) {
  const [upload, setUpload] = useState(null);
  const [error, setError] = useState('');
  const [over, setOver] = useState(false);
  const room = MAX_CAROUSEL_ITEMS - media.length;
  const blocked = !!upload || room <= 0;

  const addFiles = async (list) => {
    const files = Array.from(list || []).filter((file) => /^(image|video)\//.test(file.type)).slice(0, room);
    if (!files.length || blocked) return;
    setError('');
    try {
      for (let i = 0; i < files.length; i += 1) {
        setUpload(files.length > 1 ? `Adding ${i + 1} of ${files.length}` : 'Adding');
        const saved = await uploadDraftMediaFile(files[i]);
        setMedia((prev) => [...prev, { source: 'upload', ...saved, sort_order: prev.length }]);
      }
    } catch (err) {
      setError(err.message || 'That file could not be added.');
    } finally {
      setUpload(null);
    }
  };

  const remove = (index) => setMedia((prev) => prev.filter((_, i) => i !== index).map((item, i) => ({ ...item, sort_order: i })));
  const move = (index, step) => setMedia((prev) => reorderMedia(prev, index, index + step));

  return (
    <div
      onDragOver={(event) => { event.preventDefault(); setOver(true); }}
      onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOver(false); }}
      onDrop={(event) => { event.preventDefault(); setOver(false); addFiles(event.dataTransfer.files); }}
      className={cn('rounded-[16px]', over && 'outline-dashed outline-2 outline-offset-4 outline-ink')}
    >
      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {media.map((item, index) => (
          <li key={mediaItemKey(item, index)} className="group relative aspect-square overflow-hidden rounded-[14px] bg-neutral-100">
            <PostMediaThumb item={item} alt={`Item ${index + 1}`} className="h-full w-full object-cover" />
            <button type="button" aria-label={`Remove item ${index + 1}`} className={cn(tileButton, 'absolute right-1.5 top-1.5')} onClick={() => remove(index)}>
              <X className="h-4 w-4" />
            </button>
            {media.length > 1 ? (
              <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between">
                <button type="button" aria-label={`Move item ${index + 1} earlier`} disabled={index === 0} className={tileButton} onClick={() => move(index, -1)}><ChevronLeft className="h-4 w-4" /></button>
                <span className="rounded-full bg-ink/80 px-2 py-0.5 font-mono text-xs text-white">{index + 1}</span>
                <button type="button" aria-label={`Move item ${index + 1} later`} disabled={index === media.length - 1} className={tileButton} onClick={() => move(index, 1)}><ChevronRight className="h-4 w-4" /></button>
              </div>
            ) : null}
          </li>
        ))}
        {room > 0 ? (
          <li className={cn(!media.length && 'col-span-2 sm:col-span-4')}>
            <label className={cn(
              'flex h-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[14px] border-2 border-dashed border-neutral-300 px-3 py-4 text-center text-sm font-semibold text-neutral-600 transition-colors focus-within:border-ink hover:border-ink hover:text-ink',
              media.length ? 'aspect-square' : 'min-h-32',
              blocked && 'pointer-events-none opacity-60',
            )}
            >
              <ImagePlus className="h-6 w-6" aria-hidden />
              {upload ? `${upload}…` : media.length ? 'Add more' : 'Add photos or a video'}
              {!media.length && !upload ? <span className="text-xs font-normal text-neutral-500">Drop them here, up to {MAX_CAROUSEL_ITEMS}</span> : null}
              <input type="file" accept="image/*,video/*" multiple className="sr-only" disabled={blocked} onChange={(event) => { addFiles(event.target.files); event.target.value = ''; }} />
            </label>
          </li>
        ) : null}
      </ul>
      {error ? <p role="alert" className="mt-2 text-sm text-rust">{error}</p> : null}
      {showCanva ? (
        <div className="mt-2.5">
          <CanvaDesignPicker
            mediaCount={media.length}
            disabled={blocked}
            postId={postId}
            onSelect={(item) => setMedia((prev) => (prev.length >= MAX_CAROUSEL_ITEMS ? prev : [...prev, {
              source: 'canva',
              canva_design_id: item.canvaDesignId,
              public_url: item.publicUrl,
              storage_path: item.storagePath,
              mime_type: item.mimeType,
              sort_order: prev.length,
            }]))}
          />
        </div>
      ) : null}
    </div>
  );
}
