/* In-browser stand-in for the database and server functions, used only in demo mode.
 * It answers the same requests the Supabase client makes, from sample data kept in
 * this browser. Nothing here talks to a real server. */
import { buildDemoDb } from './demoSeed';
import { DEMO_CLIENTS, DEMO_USERS } from './demoUsers';
import { DEMO_DB_KEY, demoRole, demoSession, demoUser, exitDemo } from './demoMode';

const RESEED_AFTER_MS = 2 * 24 * 60 * 60 * 1000;

let db = null;
function load() {
  if (db) return db;
  try { db = JSON.parse(localStorage.getItem(DEMO_DB_KEY) || 'null'); } catch { db = null; }
  // Sample dates sit around today, so old data is rebuilt.
  if (!db || Date.now() - (db.seeded_at || 0) > RESEED_AFTER_MS) { db = buildDemoDb(); save(); }
  return db;
}
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { try { localStorage.setItem(DEMO_DB_KEY, JSON.stringify(db)); } catch { /* full */ } }, 100);
}
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => { if (db) { try { localStorage.setItem(DEMO_DB_KEY, JSON.stringify(db)); } catch { /* full */ } } });
const table = (name) => { load(); if (!db[name]) db[name] = []; return db[name]; };
const uuid = () => crypto.randomUUID();
const json = (body, status = 200, headers = {}) => new Response(body === undefined ? null : JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json', ...headers },
});

/* ── filters ─────────────────────────────────────────── */
function splitTop(str, sep = ',') {
  const out = []; let depth = 0; let cur = ''; let quoted = false;
  for (const ch of str) {
    if (ch === '"') quoted = !quoted;
    if (!quoted && ch === '(') depth += 1;
    if (!quoted && ch === ')') depth -= 1;
    if (!quoted && depth === 0 && ch === sep) { out.push(cur); cur = ''; } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}
const unq = (v) => (v.startsWith('"') && v.endsWith('"') ? v.slice(1, -1) : v);
function cmp(a, b) {
  const na = Number(a); const nb = Number(b);
  if (a !== null && a !== '' && b !== '' && !Number.isNaN(na) && !Number.isNaN(nb) && typeof a !== 'boolean') return na - nb;
  return String(a ?? '').localeCompare(String(b ?? ''));
}
function test(row, col, expr) {
  let neg = false; let e = expr;
  if (e.startsWith('not.')) { neg = true; e = e.slice(4); }
  const dot = e.indexOf('.');
  const op = e.slice(0, dot); const raw = e.slice(dot + 1);
  const path = col.split('->>');
  let v = row[path[0]];
  if (path[1] !== undefined) { try { v = (typeof v === 'string' ? JSON.parse(v) : v)?.[path[1]]; } catch { v = undefined; } }
  let ok;
  switch (op) {
    case 'eq': ok = v !== null && v !== undefined && String(v) === unq(raw); break;
    case 'neq': ok = String(v) !== unq(raw); break;
    case 'gt': ok = v != null && cmp(v, raw) > 0; break;
    case 'gte': ok = v != null && cmp(v, raw) >= 0; break;
    case 'lt': ok = v != null && cmp(v, raw) < 0; break;
    case 'lte': ok = v != null && cmp(v, raw) <= 0; break;
    case 'is': ok = raw === 'null' ? v === null || v === undefined : String(Boolean(v)) === raw; break;
    case 'in': { const set = splitTop(raw.replace(/^\(|\)$/g, '')).map(unq); ok = v != null && set.includes(String(v)); break; }
    case 'like': case 'ilike': {
      const re = new RegExp(`^${unq(raw).replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/[*%]/g, '.*')}$`, op === 'ilike' ? 'i' : '');
      ok = v != null && re.test(String(v)); break;
    }
    case 'cs': { const want = raw.replace(/^[{[]|[}\]]$/g, '').split(',').map(unq); const arr = Array.isArray(v) ? v : []; ok = want.every((w) => arr.map(String).includes(w)); break; }
    default: ok = true;
  }
  return neg ? !ok : ok;
}
function testLogic(row, kind, inner) {
  const parts = splitTop(inner.replace(/^\(|\)$/g, ''));
  const res = parts.map((p) => {
    const m = p.match(/^(and|or)(\(.*\))$/);
    if (m) return testLogic(row, m[1], m[2]);
    const i = p.indexOf('.');
    return test(row, p.slice(0, i), p.slice(i + 1));
  });
  return kind === 'or' ? res.some(Boolean) : res.every(Boolean);
}
function applyFilters(rows, params) {
  const reserved = new Set(['select', 'order', 'limit', 'offset', 'on_conflict', 'columns']);
  return rows.filter((row) => {
    for (const [k, v] of params) {
      if (reserved.has(k) || k.includes('.')) continue;
      if (k === 'or' || k === 'and') { if (!testLogic(row, k, v)) return false; continue; }
      if (!test(row, k, v)) return false;
    }
    return true;
  });
}

/* ── embeds ──────────────────────────────────────────── */
const FOREIGN_KEYS = { profiles: 'user_id' };
const singular = (t) => (t.endsWith('ies') ? `${t.slice(0, -3)}y` : t.endsWith('s') ? t.slice(0, -1) : t);
function embed(rows, tableName, select) {
  if (!select || select === '*') return rows;
  const tokens = splitTop(select.replace(/\s/g, ''));
  const rels = [];
  tokens.forEach((tok) => {
    const m = tok.match(/^(?:(\w+):)?(\w+)(?:!(\w+))?\((.*)\)$/);
    if (m) rels.push({ alias: m[1] || m[2], rel: m[2], hint: m[3], inner: m[4] });
  });
  const scalarAliases = tokens.map((t) => t.match(/^(\w+):(\w+)$/)).filter(Boolean);
  if (!rels.length && !scalarAliases.length) return rows;
  return rows.map((row) => {
    const out = { ...row };
    scalarAliases.forEach(([, a, c]) => { out[a] = row[c]; });
    rels.forEach(({ alias, rel, hint, inner }) => {
      const tName = db[rel] ? rel : db[`${rel}s`] ? `${rel}s` : rel;
      const target = db[tName] || [];
      const fk = hint && hint !== 'inner' && row[hint] !== undefined ? hint : FOREIGN_KEYS[tName] || `${singular(tName)}_id`;
      if (row[fk] !== undefined) {
        const hit = target.find((x) => x.id === row[fk]) || null;
        out[alias] = hit ? embed([hit], tName, inner)[0] : null;
      } else {
        const back = `${singular(tableName)}_id`;
        out[alias] = embed(target.filter((x) => x[back] === row.id), tName, inner);
      }
    });
    return out;
  });
}

/* ── what each role can read (a rough copy of the real access rules) ── */
const TEAM_ONLY = new Set(['organizations', 'organization_members', 'workspaces', 'workspace_meta_sessions', 'canva_connections', 'publish_jobs', 'workspace_events', 'review_links', 'review_link_posts', 'hashtag_sets', 'post_results', 'client_reports']);
const MEMBER_CLIENT = { client: DEMO_CLIENTS.tidal, guest: DEMO_CLIENTS.fern };
function visible(tableName, rows) {
  const me = demoUser();
  if (tableName === 'user_notifications' || tableName === 'user_notification_reads') return rows.filter((r) => r.user_id === me.id);
  const clientId = MEMBER_CLIENT[demoRole()];
  if (!clientId) return rows;
  if (TEAM_ONLY.has(tableName)) return [];
  if (tableName === 'clients') return rows.filter((r) => r.id === clientId);
  if (tableName === 'posts' || tableName === 'client_social_account_assignments') return rows.filter((r) => r.client_id === clientId);
  if (tableName === 'post_comments') return rows.filter((r) => r.visibility !== 'internal');
  return rows;
}

/* ── REST ───────────────────────────────────────────── */
const AUTHORED = new Set(['post_comments', 'post_activity']);
async function rest(method, tableName, url, headers, bodyText) {
  const params = [...url.searchParams.entries()];
  const accept = headers.get('accept') || '';
  const prefer = headers.get('prefer') || '';
  const single = accept.includes('vnd.pgrst.object');
  const all = table(tableName);
  const me = demoUser();

  if (method === 'GET' || method === 'HEAD') {
    let rows = applyFilters(visible(tableName, all), params);
    const order = url.searchParams.get('order');
    if (order) {
      const keys = order.split(',').map((o) => { const [c, dir] = o.split('.'); return { c, desc: dir === 'desc' }; });
      rows = [...rows].sort((a, b) => { for (const k of keys) { const d = cmp(a[k.c], b[k.c]); if (d) return k.desc ? -d : d; } return 0; });
    }
    const total = rows.length;
    let from = Number(url.searchParams.get('offset') || 0);
    let lim = url.searchParams.get('limit');
    const range = headers.get('range');
    if (range) { const [a, b] = range.split('-').map(Number); from = a; lim = b - a + 1; }
    if (lim != null) rows = rows.slice(from, from + Number(lim)); else if (from) rows = rows.slice(from);
    rows = embed(rows, tableName, url.searchParams.get('select'));
    const cr = { 'content-range': `${total ? from : '*'}-${total ? from + rows.length - 1 : ''}/${total}` };
    if (method === 'HEAD') return new Response(null, { status: 200, headers: cr });
    if (single) {
      if (rows.length !== 1) return json({ code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned', details: `${rows.length} rows` }, 406);
      return json(rows[0], 200, cr);
    }
    return json(rows, 200, cr);
  }

  let body = null;
  try { body = bodyText ? JSON.parse(bodyText) : null; } catch { body = null; }
  const now = new Date().toISOString();
  const wantRows = prefer.includes('return=representation');
  const reply = (rows) => {
    save();
    const shaped = embed(rows, tableName, url.searchParams.get('select'));
    if (!wantRows) return new Response(null, { status: method === 'POST' ? 201 : 204 });
    if (single) return shaped.length ? json(shaped[0], method === 'POST' ? 201 : 200) : json({ code: 'PGRST116', message: 'No rows' }, 406);
    return json(shaped, method === 'POST' ? 201 : 200);
  };

  if (method === 'POST') {
    const list = Array.isArray(body) ? body : [body || {}];
    const upsert = prefer.includes('resolution=merge-duplicates') || prefer.includes('resolution=ignore-duplicates');
    const conflictCols = (url.searchParams.get('on_conflict') || 'id').split(',');
    const out = list.map((rowIn) => {
      if (upsert) {
        const hit = all.find((r) => conflictCols.every((c) => rowIn[c] !== undefined && String(r[c]) === String(rowIn[c])));
        if (hit) { if (!prefer.includes('ignore-duplicates')) Object.assign(hit, rowIn, { updated_at: now }); return hit; }
      }
      const row = { id: uuid(), created_at: now, updated_at: now, ...rowIn };
      if (tableName === 'posts') row.created_by ??= me.id;
      if (AUTHORED.has(tableName)) row.user_id ??= me.id;
      all.push(row);
      return row;
    });
    return reply(out);
  }
  if (method === 'PATCH') {
    const rows = applyFilters(all, params);
    rows.forEach((r) => Object.assign(r, body || {}, { updated_at: now }));
    return reply(rows);
  }
  if (method === 'DELETE') {
    const rows = applyFilters(all, params);
    db[tableName] = all.filter((r) => !rows.includes(r));
    return reply(rows);
  }
  return json({ message: 'Not supported in demo' }, 405);
}

/* ── server functions ───────────────────────────────── */
function publish(postId) {
  const post = table('posts').find((p) => p.id === postId);
  if (!post) return { status: 'failed', errors: ['Post not found'] };
  const now = new Date().toISOString();
  Object.assign(post, { status: 'published', published_at: now, error_message: null, updated_at: now });
  db.post_targets = table('post_targets').filter((t) => t.post_id !== postId);
  ['facebook', 'instagram'].filter((p) => post[`publish_${p}`]).forEach((platform) => db.post_targets.push({
    id: uuid(), post_id: postId, platform, social_account_id: post[`${platform}_account_id`], status: 'published', permalink: null, error_message: null, published_at: now,
  }));
  db.post_activity.push({ id: uuid(), post_id: postId, user_id: demoUser().id, action: 'published', detail: 'Published in the demo. Nothing was sent to Facebook or Instagram.', created_at: now });
  save();
  return { status: 'published' };
}

/** Same answer as the report-by-token function. */
function reportLink({ token }) {
  const report = table('client_reports').find((row) => row.token === token && !row.revoked_at);
  if (!report) return json({ error: 'This report was switched off or the link is not complete.' }, 404);
  report.last_opened_at = new Date().toISOString();
  save();
  const client = table('clients').find((row) => row.id === report.client_id);
  const posts = embed(table('posts').filter((row) => row.client_id === client.id && row.status === 'published'), 'posts', 'post_media(id),post_results(id)');
  return json({ month: report.month, note: report.note, client: client.name, timeZone: client.default_timezone, from: table('organizations')[0].name, posts });
}

/** Same answers as the review-by-token function, for the demo's review links. */
function reviewLink({ token, action, name, postIds = [], decision, comment }) {
  const now = new Date().toISOString();
  const link = table('review_links').find((row) => row.token === token && !row.revoked_at && row.expires_at > now);
  if (!link) return json({ error: 'This link has ended or was switched off.' }, 404);
  link.last_opened_at = now;
  const ids = table('review_link_posts').filter((row) => row.review_link_id === link.id).map((row) => row.post_id);
  const posts = table('posts').filter((post) => ids.includes(post.id) && post.approval_status !== 'draft');
  const canAnswer = (post) => post.status === 'draft' && ['pending', 'changes_requested'].includes(post.approval_status);
  if (action === 'answer') {
    const answered = posts.filter((post) => postIds.includes(post.id) && canAnswer(post));
    const approved = decision === 'approve';
    answered.forEach((post) => {
      post.approval_status = approved ? 'approved' : 'changes_requested';
      post.updated_at = now;
      if (comment) table('post_comments').push({ id: uuid(), post_id: post.id, user_id: null, author_name: name, body: comment, visibility: 'client', created_at: now });
      table('post_activity').push({ id: uuid(), post_id: post.id, user_id: null, action: 'review_link', detail: `${name} ${approved ? 'approved this' : 'asked for changes'} from a review link`, created_at: now });
    });
    const what = answered.length === 1 ? answered[0].internal_name || 'a post' : `${answered.length} posts`;
    [DEMO_USERS.owner, DEMO_USERS.editor].forEach((person) => table('user_notifications').push({
      id: uuid(), user_id: person.id, type: 'workflow', event: approved ? 'approved' : 'changes_requested', read_at: null, created_at: now,
      title: approved ? `${name} approved ${what}` : `${name} asked for changes to ${what}`, body: comment || null,
      href: answered.length === 1 ? `/app/posts/${answered[0].id}` : '/app/queue',
    }));
  }
  save();
  return json({
    client: table('clients').find((client) => client.id === link.client_id)?.name,
    note: link.note,
    posts: embed([...posts].sort((a, b) => cmp(a.scheduled_at || '9', b.scheduled_at || '9')), 'posts', '*,post_media(*)').map((post) => ({
      ...post,
      can_answer: canAnswer(post),
      comments: table('post_comments').filter((row) => row.post_id === post.id && row.visibility === 'client'),
    })),
  });
}

/* Fixed text: the demo never calls an AI. */
const CAPTIONS = [
  'Good things take a slow hand. Come and see what we made this morning.',
  'You asked, we made more. First come, first served from nine.',
  'Tell us honestly: would you share this one, or keep it to yourself?',
];
const MORE_CAPTIONS = [
  'Some mornings go exactly right. This was one of them.',
  'Three of us, one table, a lot of coffee. This is what came out of it.',
  'Save this for the weekend. You will thank yourself on Saturday.',
];
function demoCaptions({ length, previous = [] }) {
  if (length === 'shorter' && previous.length) return previous.map((text) => text.split(/(?<=[.?!])\s/)[0]);
  if (length === 'longer' && previous.length) return previous.map((text) => `${text}\n\nWe are here all week, and we saved you a seat.`);
  return previous[0] === CAPTIONS[0] ? MORE_CAPTIONS : CAPTIONS;
}

/* The demo client's own post pictures, as if they were made in Canva. */
function demoDesigns(clientId) {
  const posts = table('posts').filter((post) => post.client_id === clientId);
  const seen = new Set();
  return posts.flatMap((post) => {
    const media = table('post_media').find((row) => row.post_id === post.id && row.public_url?.startsWith('/demo/'));
    if (!media || seen.has(media.public_url)) return [];
    seen.add(media.public_url);
    return [{ id: post.id, title: post.internal_name, thumbnailUrl: media.public_url }];
  });
}

/* In the demo any token works, and every page moves to the portfolio. */
function connectBusiness() {
  const [login] = table('workspace_meta_sessions');
  let business = table('workspace_meta_sessions').find((row) => row.kind === 'business');
  if (!business) {
    business = { ...login, id: crypto.randomUUID(), kind: 'business', meta_user_id: 'demo-business', meta_user_name: 'socialHyve posting', token_expires_at: null };
    table('workspace_meta_sessions').push(business);
  }
  const accounts = table('social_accounts');
  accounts.forEach((row) => { row.meta_session_id = business.id; row.token_expires_at = null; });
  save();
  return { accounts: accounts.length, expiresAt: null };
}

function serverFunction(name, body = {}) {
  load();
  switch (name) {
    case 'publish-post': return publish(body.postId);
    case 'generate-caption': return { captions: demoCaptions(body) };
    case 'canva-list-designs': return { designs: demoDesigns(body.clientId) };
    case 'meta-connect-business': return connectBusiness();
    case 'post-results': return { updated: 0, failed: 0, problem: null };
    case 'meta-search-locations': return { locations: [], results: [] };
    case 'create-notifications':
    case 'send-workflow-email':
    case 'send-push-notification':
      return { ok: true, demo: true };
    default: return { ok: true, demo: true };
  }
}

/** Pictures added in the demo stay in this tab only. */
export const demoStorage = {
  files: new Map(),
  from() {
    const { files } = this;
    const url = (path) => files.get(path) || '';
    return {
      upload: async (path, file) => { files.set(path, URL.createObjectURL(file)); return { data: { path }, error: null }; },
      getPublicUrl: (path) => ({ data: { publicUrl: url(path) } }),
      createSignedUrl: async (path) => ({ data: { signedUrl: url(path) }, error: null }),
      move: async (from, to) => { files.set(to, url(from)); return { data: {}, error: null }; },
      copy: async (from, to) => { files.set(to, url(from)); return { data: {}, error: null }; },
      remove: async () => ({ data: [], error: null }),
      list: async () => ({ data: [], error: null }),
    };
  },
};

/** fetch() replacement handed to the Supabase client in demo mode. */
export async function demoFetch(input, init = {}) {
  const url = new URL(typeof input === 'string' ? input : input.url || String(input));
  const method = (init.method || 'GET').toUpperCase();
  const headers = new Headers(init.headers);
  const bodyText = typeof init.body === 'string' ? init.body : null;
  const path = url.pathname;
  load();

  if (path.startsWith('/auth/v1/')) {
    if (path.endsWith('/logout')) { setTimeout(exitDemo, 50); return new Response(null, { status: 204 }); }
    if (path.endsWith('/user')) return json(demoSession().user);
    if (path.endsWith('/token')) return json(demoSession());
    return json({});
  }
  if (path.startsWith('/rest/v1/rpc/')) {
    const args = bodyText ? JSON.parse(bodyText) : {};
    if (path.endsWith('/create_client')) {
      const row = { id: uuid(), organization_id: db.organizations[0].id, name: args.p_name, slug: args.p_name.toLowerCase().replace(/\W+/g, '-'), default_timezone: args.p_timezone, created_at: new Date().toISOString(), settings: {} };
      db.clients.push(row);
      save();
      return json(row);
    }
    return json(null);
  }
  if (path.startsWith('/rest/v1/')) return rest(method, path.split('/')[3], url, headers, bodyText);
  if (path.startsWith('/functions/v1/')) {
    const name = path.split('/')[3];
    const body = bodyText ? JSON.parse(bodyText) : {};
    if (name === 'review-by-token') return reviewLink(body);
    if (name === 'report-by-token') return reportLink(body);
    return json(serverFunction(name, body));
  }
  return json({});
}
