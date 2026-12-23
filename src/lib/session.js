import { supabase } from './supabase';

/**
 * Who is signed in, read from this browser instead of asking the server each time.
 * Same shape as supabase.auth.getUser(). The database still checks every request itself.
 */
export async function currentUser() {
  const { data, error } = await supabase.auth.getSession();
  return { data: { user: data?.session?.user ?? null }, error };
}
