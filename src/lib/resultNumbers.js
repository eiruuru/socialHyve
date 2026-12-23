/* Sums for the Results page and the monthly report. Null means the platform did not tell us. */

const KEYS = ['reach', 'likes', 'comments', 'shares', 'saves'];

const sum = (values) => values.reduce((all, value) => (value == null ? all : (all ?? 0) + value), null);

/** The month a moment falls in for the client, as 2026-12. */
export function monthOf(iso, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timeZone || undefined, year: 'numeric', month: '2-digit' }).formatToParts(new Date(iso));
  const get = (type) => parts.find((part) => part.type === type).value;
  return `${get('year')}-${get('month')}`;
}

export function shiftMonth(month, steps) {
  const [year, number] = month.split('-').map(Number);
  return new Date(Date.UTC(year, number - 1 + steps, 1)).toISOString().slice(0, 7);
}

export function monthName(month, { year = true } = {}) {
  return new Intl.DateTimeFormat('en', { timeZone: 'UTC', month: 'long', ...(year ? { year: 'numeric' } : {}) }).format(new Date(`${month}-01T00:00:00Z`));
}

/** One post with Facebook and Instagram added up. */
export function withTotals(post) {
  const results = post.post_results || [];
  return { ...post, totals: Object.fromEntries(KEYS.map((key) => [key, sum(results.map((row) => row[key]))])) };
}

const reactions = (post) => (post.totals.likes || 0) + (post.totals.comments || 0);

/** What to rank posts by: reach when we know it, otherwise likes and comments. */
export function score(post, by = 'best') {
  if (by === 'newest') return Date.parse(post.published_at);
  if (by !== 'best') return post.totals[by] ?? -1;
  return post.totals.reach ?? reactions(post);
}

export function sortPosts(posts, by = 'best') {
  return [...posts].sort((a, b) => score(b, by) - score(a, by) || reactions(b) - reactions(a) || Date.parse(b.published_at) - Date.parse(a.published_at));
}

/** Everything a month page needs, from the posts of that month and the one before. */
export function summarizeMonth(allPosts, month, timeZone) {
  const inMonth = (key) => allPosts.filter((post) => post.published_at && monthOf(post.published_at, timeZone) === key).map(withTotals);
  const posts = inMonth(month);
  const before = inMonth(shiftMonth(month, -1));
  const totals = (list) => Object.fromEntries(KEYS.map((key) => [key, sum(list.map((post) => post.totals[key]))]));
  const known = posts.filter((post) => (post.post_results || []).some((row) => row.likes != null || row.reach != null));
  const [best] = sortPosts(known);
  return { posts, known: known.length, totals: totals(posts), before: { count: before.length, totals: totals(before) }, best: best && score(best) > 0 ? best : null };
}

/** "18% more likes than in November", or null when there is nothing fair to compare, such as a month that is not over. */
export function comparison({ totals, before }, month, timeZone, now = new Date()) {
  if (month >= monthOf(now.toISOString(), timeZone)) return null;
  const key = totals.reach != null && before.totals.reach ? 'reach' : 'likes';
  const [count, then] = [totals[key], before.totals[key]];
  if (count == null || !then) return null;
  const last = monthName(shiftMonth(month, -1), { year: false });
  const change = Math.round(((count - then) / then) * 100);
  if (Math.abs(change) < 3) return `About as ${key === 'reach' ? 'much reach' : 'many likes'} as in ${last}.`;
  if (change >= 95) return `About ${Math.round(count / then)} times the ${key} of ${last}.`;
  return `${Math.abs(change)}% ${change > 0 ? 'more' : key === 'reach' ? 'less' : 'fewer'} ${key} than in ${last}.`;
}
