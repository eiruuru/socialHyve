import { useQuery } from '@tanstack/react-query';
import { CANVA_DESIGNS_STALE_MS, canvaDesignsQueryKey } from '@/lib/canvaDesigns';
import { listCanvaDesigns } from '@/lib/canvaDesignsApi';

/** The client's latest designs, so it is clear the right account is connected. */
export function CanvaDesignWall({ clientId, search = '' }) {
  const { data, isLoading } = useQuery({
    queryKey: canvaDesignsQueryKey(clientId),
    queryFn: () => listCanvaDesigns({ clientId }),
    staleTime: CANVA_DESIGNS_STALE_MS,
  });
  const designs = (data?.designs || []).filter((design) => (design.title || '').toLowerCase().includes(search.toLowerCase())).slice(0, 6);
  if (isLoading) return <div className="h-28 rounded-[14px] bg-neutral-100" aria-label="Loading designs" />;
  if (!designs.length) return <p className="text-neutral-500">{search ? `No recent design has "${search}" in its name.` : 'No designs in this Canva account yet.'}</p>;
  return (
    <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
      {designs.map((design) => (
        <li key={design.id} className="min-w-0">
          {design.thumbnailUrl
            ? <img src={design.thumbnailUrl} alt="" loading="lazy" className="aspect-square w-full rounded-[14px] bg-neutral-100 object-cover" />
            : <div className="aspect-square rounded-[14px] bg-neutral-100" />}
          <p className="mt-1.5 truncate text-sm font-medium">{design.title || 'Untitled'}</p>
        </li>
      ))}
    </ul>
  );
}
