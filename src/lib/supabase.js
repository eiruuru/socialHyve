import { createClient } from '@supabase/supabase-js';
import { DEMO_AUTH_KEY, DEMO_URL, isDemoMode } from '@/demo/demoMode';
import { demoFetch, demoStorage } from '@/demo/demoFetch';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY');
}

/**
 * Demo mode (previews only): every request is answered in the browser from sample
 * data, so the real database is never contacted.
 */
function createDemoClient() {
  const client = createClient(DEMO_URL, 'demo-anon-key', {
    auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, storageKey: DEMO_AUTH_KEY },
    global: { fetch: demoFetch },
  });
  const channel = { on: () => channel, subscribe: () => channel, unsubscribe: async () => 'ok' };
  client.channel = () => channel;
  client.removeChannel = async () => 'ok';
  Object.defineProperty(client, 'storage', { value: demoStorage });
  return client;
}

export const supabase = isDemoMode() ? createDemoClient() : createClient(supabaseUrl || DEMO_URL, supabaseAnonKey || 'missing', {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
