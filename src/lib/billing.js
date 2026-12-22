import { supabase } from './supabase';
import { invokeFunction } from './supabaseFunctions';
import { PLAN_IDS } from './plans';

/** The page to pay on, or null when a paying workspace was moved to the plan right away. */
export async function createCheckout(plan) {
  if (plan !== PLAN_IDS.STARTER && plan !== PLAN_IDS.PRO) {
    throw new Error('Invalid plan');
  }
  const result = await invokeFunction('creemCreateCheckout', { plan });
  if (result?.changed) return null;
  if (!result?.checkoutUrl) {
    throw new Error(result?.error || 'Could not start checkout');
  }
  return result.checkoutUrl;
}

/** Creem's page for the card, receipts and cancelling. */
export async function openBillingPortal() {
  const { url } = await invokeFunction('creemPortal');
  window.location.href = url;
}

export async function getOrganizationBilling(organizationId) {
  if (!organizationId) return null;
  const { data, error } = await supabase
    .from('organizations')
    .select('*')
    .eq('id', organizationId)
    .maybeSingle();
  if (error) throw error;
  return data;
}
