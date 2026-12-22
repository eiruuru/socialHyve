import { errorResponse, HttpError } from '../_shared/access.ts';
import { handleOptions, jsonResponse } from '../_shared/cors.ts';
import { getServiceClient } from '../_shared/supabase.ts';

const DAY = 24 * 60 * 60 * 1000;

/** What a client sees from a report link: one month of one client, nothing else. */
Deno.serve(async (req) => {
  const opt = handleOptions(req);
  if (opt) return opt;

  try {
    const { token } = await req.json().catch(() => ({}));
    const service = getServiceClient();
    const { data: report, error } = typeof token === 'string' && token.length >= 32
      ? await service
        .from('client_reports')
        .select('id, month, note, client_id, clients(name, default_timezone, organizations(name))')
        .eq('token', token)
        .is('revoked_at', null)
        .maybeSingle()
      : { data: null, error: null };
    if (error) throw error;
    if (!report) throw new HttpError(404, 'This report was switched off or the link is not complete.');

    // The month before comes along so the page can compare. A day extra covers every time zone.
    const start = new Date(`${report.month}-01T00:00:00Z`);
    const from = new Date(start);
    from.setUTCMonth(from.getUTCMonth() - 1);
    const to = new Date(start);
    to.setUTCMonth(to.getUTCMonth() + 1);
    const { data: posts, error: postsError } = await service
      .from('posts')
      .select('id, caption, internal_name, published_at, post_media(id, public_url, mime_type, sort_order), post_results(platform, reach, views, likes, comments, shares, saves, permalink)')
      .eq('client_id', report.client_id)
      .eq('status', 'published')
      .gte('published_at', new Date(from.getTime() - DAY).toISOString())
      .lte('published_at', new Date(to.getTime() + DAY).toISOString())
      .order('published_at', { ascending: true });
    if (postsError) throw postsError;

    await service.from('client_reports').update({ last_opened_at: new Date().toISOString() }).eq('id', report.id);

    const client = report.clients as unknown as { name: string; default_timezone: string | null; organizations: { name: string } | null };
    return jsonResponse({
      month: report.month,
      note: report.note,
      client: client.name,
      timeZone: client.default_timezone || 'UTC',
      from: client.organizations?.name || null,
      posts,
    });
  } catch (err) {
    return errorResponse(err);
  }
});
