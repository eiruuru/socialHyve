import { jsonResponse } from '../_shared/cors.ts';
import { getServiceClient } from '../_shared/supabase.ts';
import { signedByHyveHQ } from '../_shared/hiveSign.js';

/**
 * Server to server only: HyveHQ asks which clients a person manages here, and what is planned for one of them.
 * Reads only. The request is signed with a secret both apps hold, and the person's own access here still decides.
 */
Deno.serve(async (req) => {
  if (req.method !== 'POST') return jsonResponse({ error: 'Not found' }, 404);
  try {
    const text = await req.text();
    const ok = await signedByHyveHQ({ secret: Deno.env.get('HYVEHQ_LINK_KEY') || '', time: req.headers.get('x-hive-time'), sign: req.headers.get('x-hive-sign'), text });
    if (!ok) return jsonResponse({ error: 'Not found' }, 404);
    const body = JSON.parse(text);
    const service = getServiceClient();
    const email = String(body.email || '').trim().toLowerCase();

    // People can edit the email on their profile, so the confirmed sign-in email has the last word.
    const { data: rows, error: findError } = await service.from('profiles').select('id').ilike('email', email.replace(/[\\%_]/g, '\\$&')).limit(5);
    if (findError) throw findError;
    let userId = '';
    for (const row of rows || []) {
      const { data } = await service.auth.admin.getUserById(row.id);
      if (data.user?.email?.toLowerCase() === email && data.user.email_confirmed_at) { userId = data.user.id; break; }
    }
    if (!userId) return jsonResponse({ error: 'There is no socialHyve account with your HyveHQ email address.' }, 404);

    const [members, owned] = await Promise.all([
      service.from('organization_members').select('organization_id').eq('user_id', userId),
      service.from('organizations').select('id').eq('owner_id', userId),
    ]);
    if (members.error || owned.error) throw members.error || owned.error;
    const orgs = [...new Set([...(members.data || []).map((m) => m.organization_id), ...(owned.data || []).map((o) => o.id)])];
    if (!orgs.length) return jsonResponse({ clients: [] });

    if (body.action === 'clients') {
      const { data, error } = await service.from('clients').select('id, name').in('organization_id', orgs).order('name').limit(200);
      if (error) throw error;
      return jsonResponse({ clients: data || [] });
    }
    if (body.action === 'status') {
      const { data: client } = await service.from('clients').select('id, name').eq('id', String(body.client_id || '')).in('organization_id', orgs).maybeSingle();
      if (!client) return jsonResponse({ error: 'You no longer have this client in socialHyve.' }, 404);
      const now = new Date().toISOString();
      const month = `${now.slice(0, 7)}-01T00:00:00Z`;
      const posts = () => service.from('posts').select('id', { count: 'exact', head: true }).eq('client_id', client.id);
      const [scheduled, waiting, changes, published, failed, next] = await Promise.all([
        posts().eq('status', 'scheduled').gte('scheduled_at', now),
        posts().eq('approval_status', 'pending').in('status', ['draft', 'scheduled']),
        posts().eq('approval_status', 'changes_requested').in('status', ['draft', 'scheduled']),
        posts().eq('status', 'published').gte('published_at', month),
        posts().eq('status', 'failed'),
        service.from('posts').select('scheduled_at').eq('client_id', client.id).eq('status', 'scheduled').gte('scheduled_at', now).order('scheduled_at').limit(1).maybeSingle(),
      ]);
      const bad = [scheduled, waiting, changes, published, failed, next].find((r) => r.error);
      if (bad) throw bad.error;
      return jsonResponse({ name: client.name, status: { scheduled: scheduled.count || 0, waiting: waiting.count || 0, changes: changes.count || 0, published: published.count || 0, failed: failed.count || 0, next: next.data?.scheduled_at || null } });
    }
    return jsonResponse({ error: 'Bad request' }, 400);
  } catch (err) {
    console.error('hyvehq-link', (err as Error)?.message);
    return jsonResponse({ error: 'socialHyve had a problem. Try again in a minute.' }, 500);
  }
});
