/** Reads how one published post is doing on Facebook or Instagram. */

export type Result = {
  reach: number | null;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  permalink: string | null;
  /** Why something is missing: 'permission', 'gone' or null. */
  problem: 'permission' | 'gone' | null;
};

type Json = Record<string, unknown>;
type Get = (path: string, params: Record<string, string>) => Promise<Json>;

export class GraphError extends Error {
  code: number | null;

  constructor(message: string, code: number | null) {
    super(message);
    this.code = code;
  }
}

const number = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const total = (value: unknown): number | null => number((value as { summary?: { total_count?: number } } | undefined)?.summary?.total_count);

const isPermission = (err: unknown) => err instanceof GraphError && err.code != null && (err.code === 10 || (err.code >= 200 && err.code < 300));
const isGone = (err: unknown) => err instanceof GraphError && err.code === 100;

/** Turns an insights answer into { metric: value }. */
export function readInsights(data: Json): Record<string, number | null> {
  const out: Record<string, number | null> = {};
  for (const row of (data.data as Json[] | undefined) || []) {
    const values = row.values as { value?: unknown }[] | undefined;
    out[String(row.name)] = number((row.total_value as { value?: unknown } | undefined)?.value ?? values?.[0]?.value);
  }
  return out;
}

/** Insights need their own permission, so a refusal only leaves those numbers empty. */
async function insights(get: Get, id: string, metric: string): Promise<{ values: Record<string, number | null>; denied: boolean }> {
  try {
    return { values: readInsights(await get(`${id}/insights`, { metric })), denied: false };
  } catch (err) {
    // Instagram also answers with code 10 when fewer than five people saw a story.
    const tooFew = /not enough viewers/i.test((err as Error).message);
    return { values: {}, denied: isPermission(err) && !tooFew };
  }
}

const EMPTY: Result = { reach: null, views: null, likes: null, comments: null, shares: null, saves: null, permalink: null, problem: null };

export async function readInstagramResult(get: Get, id: string): Promise<Result> {
  let media: Json;
  try {
    media = await get(id, { fields: 'like_count,comments_count,permalink,media_product_type' });
  } catch (err) {
    if (isGone(err)) return { ...EMPTY, problem: 'gone' };
    throw err;
  }
  const story = media.media_product_type === 'STORY';
  const { values, denied } = await insights(get, id, story ? 'reach,views,shares' : 'reach,views,shares,saved');
  return {
    reach: values.reach ?? null,
    views: values.views ?? null,
    likes: number(media.like_count),
    comments: number(media.comments_count),
    shares: values.shares ?? null,
    saves: values.saved ?? null,
    permalink: (media.permalink as string) || null,
    problem: denied ? 'permission' : null,
  };
}

/**
 * Photos and videos posted on their own were saved with the id of the file. The
 * post around it is called page_file, and only the post has reach.
 */
export async function readFacebookResult(get: Get, pageId: string, id: string): Promise<Result> {
  const postId = id.includes('_') ? id : `${pageId}_${id}`;
  let post: Json | null = null;
  let last: unknown = null;
  const attempts: [string, string][] = [
    [postId, 'reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0),shares,permalink_url'],
    [id, 'likes.summary(total_count).limit(0),comments.summary(total_count).limit(0),permalink_url'],
    [id, 'permalink_url'],
  ];
  for (const [node, fields] of attempts) {
    try {
      post = await get(node, { fields });
      break;
    } catch (err) {
      last = err;
      if (!(err instanceof GraphError) || !(isGone(err) || isPermission(err))) throw err;
    }
  }
  if (!post) {
    if (isGone(last)) return { ...EMPTY, problem: 'gone' };
    return { ...EMPTY, problem: 'permission' };
  }
  const { values, denied } = await insights(get, postId, 'post_total_media_view_unique,post_media_view');
  const link = (post.permalink_url as string) || null;
  return {
    reach: values.post_total_media_view_unique ?? null,
    views: values.post_media_view ?? null,
    likes: total(post.reactions) ?? total(post.likes),
    comments: total(post.comments),
    // Facebook leaves shares out when there are none.
    shares: post.reactions ? number((post.shares as { count?: number } | undefined)?.count) ?? 0 : null,
    saves: null,
    permalink: link?.startsWith('/') ? `https://www.facebook.com${link}` : link,
    problem: denied ? 'permission' : null,
  };
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** New posts move fast; after two days once a day is plenty, after five weeks we stop. */
export function isResultDue({ publishedAt, fetchedAt, now = Date.now() }: { publishedAt: string; fetchedAt: string | null; now?: number }): boolean {
  const age = now - Date.parse(publishedAt);
  if (age > 35 * DAY) return false;
  if (!fetchedAt) return true;
  return now - Date.parse(fetchedAt) >= (age < 2 * DAY ? 50 * 60 * 1000 : 23 * HOUR);
}

/** Never swap a number we have for nothing: story numbers disappear after a day. */
export function keepKnownNumbers(next: Result, known: Partial<Result> | null | undefined): Result {
  if (!known) return next;
  const merged = { ...next };
  for (const key of ['reach', 'views', 'likes', 'comments', 'shares', 'saves', 'permalink'] as const) {
    if (merged[key] == null && known[key] != null) (merged as Record<string, unknown>)[key] = known[key];
  }
  return merged;
}
