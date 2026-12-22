import { assertWorkspaceAdmin } from '../_shared/billing.ts';
import { handleOptions, jsonResponse } from '../_shared/cors.ts';
import { creemFetch, getCreemConfig } from '../_shared/creem.ts';
import { getOrganizationForUser, getServiceClient, requireUser } from '../_shared/supabase.ts';

/** A link to Creem's own page to change the card, get receipts or cancel. */
Deno.serve(async (req) => {
  const opt = handleOptions(req);
  if (opt) return opt;

  try {
    const { supabase, user } = await requireUser(req);
    if (!getCreemConfig().apiKey) {
      return jsonResponse({ error: 'Online payments are not set up yet.' }, 503);
    }

    const org = await getOrganizationForUser(supabase, user.id);
    if (!org?.id) return jsonResponse({ error: 'Organization not found' }, 404);
    const service = getServiceClient();
    await assertWorkspaceAdmin(service, user.id, org.id);

    const { data } = await service.from('organizations').select('creem_customer_id').eq('id', org.id).maybeSingle();
    if (!data?.creem_customer_id) {
      return jsonResponse({ error: 'There is no paid plan to manage yet.' }, 404);
    }

    const portal = await creemFetch('/customers/billing', {
      method: 'POST',
      body: JSON.stringify({ customer_id: data.creem_customer_id }),
    });
    const url = (portal as { customer_portal_link?: string }).customer_portal_link;
    if (!url) return jsonResponse({ error: 'Creem did not send a link. Please try again.' }, 502);
    return jsonResponse({ url });
  } catch (err) {
    return jsonResponse({ error: (err as Error).message }, 400);
  }
});
