import { supabase } from '@/lib/supabase';

/** Sets for a client, or null when the database does not have them yet. */
export async function listHashtagSets(clientId) {
  const { data, error } = await supabase.from('hashtag_sets').select('*').eq('client_id', clientId).order('name');
  return error ? null : data;
}

export async function saveHashtagSet({ clientId, name, tags }) {
  const { error } = await supabase.from('hashtag_sets').insert({ client_id: clientId, name, tags });
  if (error) throw error;
}

export async function deleteHashtagSet(id) {
  const { error } = await supabase.from('hashtag_sets').delete().eq('id', id);
  if (error) throw error;
}

export function findHashtags(text = '') {
  return [...new Set(text.match(/#[\p{L}\p{N}_]+/gu) || [])].join(' ');
}
