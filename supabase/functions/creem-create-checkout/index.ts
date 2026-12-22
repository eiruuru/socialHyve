import { assertWorkspaceAdmin } from '../_shared/billing.ts';
import { handleOptions, jsonResponse } from '../_shared/cors.ts';
import {
  creemFetch,
  getCreemConfig,
  productIdForPlan,
} from '../_shared/creem.ts';
import { getOrganizationForUser, getServiceClient, requireUser } from '../_shared/supabase.ts';

Deno.serve(async (req) => {
  const opt = handleOptions(req);
  if (opt) return opt;

  try {
    const { supabase, user } = await requireUser(req);
    const body = await req.json().catch(() => ({}));
    const plan = String(body.plan || '').trim();
    const config = getCreemConfig();

    if (!config.apiKey) {
      return jsonResponse({ error: 'CREEM_API_KEY is not configured.' }, 503);
    }

    const productId = productIdForPlan(plan);
    if (!productId) {
      return jsonResponse({ error: 'Invalid plan or CREEM product id not configured.' }, 400);
    }

    const org = await getOrganizationForUser(supabase, user.id);
    if (!org?.id) return jsonResponse({ error: 'Organization not found' }, 404);

    const service = getServiceClient();
    await assertWorkspaceAdmin(service, user.id, org.id);

    // Somebody who already pays moves to the other plan. A second checkout would bill them twice.
    const { data: current } = await service
      .from('organizations')
      .select('plan, subscription_status, creem_subscription_id')
      .eq('id', org.id)
      .maybeSingle();
    if (current?.creem_subscription_id && ['active', 'trialing', 'past_due'].includes(current.subscription_status)) {
      if (current.plan === plan) return jsonResponse({ error: 'You are already on this plan.' }, 400);
      await creemFetch(`/subscriptions/${encodeURIComponent(current.creem_subscription_id)}/upgrade`, {
        method: 'POST',
        body: JSON.stringify({ product_id: productId, update_behavior: 'proration-charge-immediately' }),
      });
      const { error } = await service.from('organizations').update({ plan }).eq('id', org.id);
      if (error) throw error;
      return jsonResponse({ changed: true, plan });
    }

    const successUrl = `${config.appUrl}/app/settings/account?tab=billing&checkout=success`;
    const payload: Record<string, unknown> = {
      product_id: productId,
      success_url: successUrl,
      metadata: {
        organization_id: org.id,
        plan,
        user_id: user.id,
      },
      customer: {
        email: user.email,
      },
    };

    const checkout = await creemFetch('/checkouts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    const checkoutUrl = (checkout as { checkout_url?: string }).checkout_url;
    if (!checkoutUrl) {
      return jsonResponse({ error: 'Creem did not return a checkout URL.' }, 502);
    }

    return jsonResponse({ checkoutUrl, checkoutId: (checkout as { id?: string }).id });
  } catch (err) {
    return jsonResponse({ error: (err as Error).message }, 400);
  }
});
