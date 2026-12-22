import { handleOptions, jsonResponse } from '../_shared/cors.ts';
import { errorResponse, requireClientAccess } from '../_shared/access.ts';
import { getServiceClient, META_GRAPH } from '../_shared/supabase.ts';
import { readToken } from '../_shared/accountTokens.ts';
import { pickPrimaryAccount } from '../_shared/socialAccounts.ts';

type IgMediaItem = {
  id?: string;
  media_type?: string;
  media_url?: string;
  thumbnail_url?: string;
  timestamp?: string;
  permalink?: string;
  children?: { data?: IgMediaItem[] };
};

async function loadClientAssignedAccounts(
  service: ReturnType<typeof getServiceClient>,
  clientId: string,
) {
  const { data: rows, error } = await service
    .from('client_social_account_assignments')
    .select('is_primary, social_accounts(*)')
    .eq('client_id', clientId);

  if (error) throw error;

  return (rows || []).map((row) => ({
    ...(row.social_accounts as unknown as Record<string, unknown> & { id: string; platform: string }),
    is_primary: row.is_primary,
  }));
}

Deno.serve(async (req) => {
  const opt = handleOptions(req);
  if (opt) return opt;

  try {
    const body = await req.json().catch(() => ({}));
    const clientId = body.clientId as string | undefined;
    if (!clientId) return jsonResponse({ error: 'clientId required' }, 400);
    await requireClientAccess(req, clientId);

    const service = getServiceClient();
    const accounts = await loadClientAssignedAccounts(service, clientId);
    const account = pickPrimaryAccount(accounts, 'instagram');
    if (!account) return jsonResponse({ media: [] });

    const igUserId = account.ig_user_id || account.external_id;
    const token = await readToken((account.page_access_token || account.access_token) as string);
    if (!igUserId || !token) return jsonResponse({ media: [] });

    const url = new URL(`${META_GRAPH}/${igUserId}/media`);
    url.searchParams.set(
      'fields',
      'id,media_type,media_url,thumbnail_url,timestamp,permalink,children{media_type,media_url,thumbnail_url}',
    );
    url.searchParams.set('limit', '12');
    url.searchParams.set('access_token', token);

    const res = await fetch(url);
    const data = await res.json();
    if (data.error) throw new Error(data.error.message);

    const media = (data.data || []).map((item: IgMediaItem) => {
      const isVideo = (item.media_type || '').includes('VIDEO');
      const children = item.children?.data || [];
      const isCarousel = item.media_type === 'CAROUSEL_ALBUM' || children.length > 0;
      const firstChild = children[0];
      const thumbUrl = isCarousel && firstChild
        ? (firstChild.media_type?.includes('VIDEO')
          ? firstChild.thumbnail_url || firstChild.media_url
          : firstChild.media_url)
        : isVideo
        ? item.thumbnail_url || item.media_url
        : item.media_url;

      return {
        id: `ig-${item.id}`,
        external: true,
        timestamp: item.timestamp,
        permalink: item.permalink,
        isCarousel,
        post_media: [{
          public_url: thumbUrl,
          mime_type: isVideo ? 'video/mp4' : 'image/jpeg',
          sort_order: 0,
        }],
      };
    });

    return jsonResponse({ media });
  } catch (err) {
    return errorResponse(err);
  }
});
