import { supabase } from './supabase';
import { invokeFunction } from './supabaseFunctions';
import { shiftMonth } from './resultNumbers';

const DAY = 24 * 60 * 60 * 1000;

/** Published posts of a month and the one before, with their numbers. */
export async function listMonthResults(clientId, month) {
  const from = Date.parse(`${shiftMonth(month, -1)}-01T00:00:00Z`) - DAY;
  const to = Date.parse(`${shiftMonth(month, 1)}-01T00:00:00Z`) + DAY;
  const { data, error } = await supabase
    .from('posts')
    .select('id, caption, internal_name, published_at, post_media(id, public_url, storage_path, mime_type, sort_order), post_results(platform, reach, views, likes, comments, shares, saves, permalink, problem, fetched_at)')
    .eq('client_id', clientId)
    .eq('status', 'published')
    .gte('published_at', new Date(from).toISOString())
    .lte('published_at', new Date(to).toISOString())
    .order('published_at', { ascending: true });
  if (error) throw error;
  return data;
}

export function fetchLatestNumbers(clientId, month) {
  return invokeFunction('postResults', { clientId, month });
}

export function reportUrl(token) {
  return `${window.location.origin}/report/${token}`;
}

export async function getReport(clientId, month) {
  const { data, error } = await supabase
    .from('client_reports')
    .select('id, token, note, revoked_at, last_opened_at')
    .eq('client_id', clientId)
    .eq('month', month)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** One report per client and month. Sharing it again after switching it off makes a new link. */
export async function saveReport({ clientId, month, note, report }) {
  const values = { note: note.trim() || null, ...(report && !report.revoked_at ? {} : { token: crypto.randomUUID(), revoked_at: null }) };
  const request = report
    ? supabase.from('client_reports').update(values).eq('id', report.id)
    : supabase.from('client_reports').insert({ client_id: clientId, month, ...values });
  const { data, error } = await request.select('id, token, note, revoked_at, last_opened_at').single();
  if (error) throw error;
  return data;
}

export async function switchOffReport(id) {
  const { error } = await supabase.from('client_reports').update({ revoked_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
}
