import { errorResponse, requireClientTeam } from '../_shared/access.ts';
import { readToken } from '../_shared/accountTokens.ts';
import { handleOptions, jsonResponse } from '../_shared/cors.ts';
import { verifyCronSecret } from '../_shared/cronAuth.ts';
import { getServiceClient, META_GRAPH } from '../_shared/supabase.ts';
import { GraphError, isResultDue, keepKnownNumbers, readFacebookResult, readInstagramResult, type Result } from '../_shared/postResults.ts';

const DAY = 24 * 60 * 60 * 1000;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
/** One run stays well inside the time a function gets; the next run takes the rest. */
const MAX_PER_RUN = 80;
const AT_ONCE = 6;
/** Asking again right away gives the same numbers. */
const FRESH_MS = 10 * 60 * 1000;

type Target = {
  id: string;
  post_id: string;
  platform: 'facebook' | 'instagram';
  external_post_id: string;
  social_account_id: string | null;
  posts: { published_at: string };
  post_results: (Partial<Result> & { fetched_at: string }) | null;
};

function graphGet(token: string) {
  return async (path: string, params: Record<string, string>) => {
    const url = new URL(`${META_GRAPH}/${path}`);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    url.searchParams.set('access_token', token);
    const res = await fetch(url);
    const data = await res.json();
    if (data.error) throw new GraphError(data.error.message || 'Facebook refused this request', data.error.code ?? null);
    return data;
  };
}

/** Collect likes, comments and reach: hourly by cron, or for one client's month when somebody opens it. */
Deno.serve(async (req) => {
  const opt = handleOptions(req);
  if (opt) return opt;

  try {
    const body = await req.json().catch(() => ({}));
    const service = getServiceClient();
    let query = service
      .from('post_targets')
      .select('id, post_id, platform, external_post_id, social_account_id, posts!inner(published_at, client_id), post_results(*)')
      .eq('status', 'published')
      .not('external_post_id', 'is', null);

    const scheduled = body.mode === 'refresh';
    if (scheduled) {
      if (!await verifyCronSecret(req)) return jsonResponse({ error: 'Unauthorized' }, 401);
      query = query.gte('posts.published_at', new Date(Date.now() - 35 * DAY).toISOString());
    } else {
      await requireClientTeam(req, body.clientId);
      if (!MONTH.test(body.month || '')) return jsonResponse({ error: 'Pick a month first.' }, 400);
      // A day extra on both sides covers every time zone.
      const start = Date.parse(`${body.month}-01T00:00:00Z`);
      const end = new Date(start);
      end.setUTCMonth(end.getUTCMonth() + 1);
      query = query
        .eq('posts.client_id', body.clientId)
        .gte('posts.published_at', new Date(start - DAY).toISOString())
        .lte('posts.published_at', new Date(end.getTime() + DAY).toISOString());
    }

    const { data, error } = await query;
    if (error) throw error;
    const now = Date.now();
    const due = (data as unknown as Target[])
      .filter((target) => (scheduled
        ? isResultDue({ publishedAt: target.posts.published_at, fetchedAt: target.post_results?.fetched_at || null, now })
        : now - Date.parse(target.post_results?.fetched_at || '1970-01-01') > FRESH_MS))
      .sort((a, b) => (a.post_results?.fetched_at || '').localeCompare(b.post_results?.fetched_at || ''))
      .slice(0, MAX_PER_RUN);

    const accountIds = [...new Set(due.map((target) => target.social_account_id).filter(Boolean))];
    const { data: accounts, error: accountsError } = accountIds.length
      ? await service.from('social_accounts').select('id, page_id, page_access_token, access_token').in('id', accountIds)
      : { data: [], error: null };
    if (accountsError) throw accountsError;
    const byId = new Map((accounts || []).map((account) => [account.id, account]));

    let updated = 0;
    const problems: string[] = [];
    const work = async (target: Target) => {
      const account = byId.get(target.social_account_id);
      const token = account ? await readToken((account.page_access_token || account.access_token) as string) : null;
      if (!token) return;
      try {
        const get = graphGet(token);
        const result = target.platform === 'instagram'
          ? await readInstagramResult(get, target.external_post_id)
          : await readFacebookResult(get, String(account!.page_id), target.external_post_id);
        const { error: saveError } = await service.from('post_results').upsert({
          post_target_id: target.id,
          post_id: target.post_id,
          platform: target.platform,
          ...keepKnownNumbers(result, target.post_results),
          fetched_at: new Date().toISOString(),
        });
        if (saveError) throw saveError;
        updated += 1;
      } catch (err) {
        problems.push((err as Error).message);
      }
    };
    for (let i = 0; i < due.length; i += AT_ONCE) await Promise.all(due.slice(i, i + AT_ONCE).map(work));

    if (problems.length) console.error('post-results', problems.length, problems[0]);
    // The first reason is enough to act on; the app shows it next to the old numbers.
    return jsonResponse({ updated, failed: problems.length, problem: problems[0] || null });
  } catch (err) {
    return errorResponse(err);
  }
});
