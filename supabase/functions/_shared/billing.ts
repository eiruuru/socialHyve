import { getServiceClient } from './supabase.ts';

const ACTIVE_STATUSES = new Set(['active', 'trialing']);

export function isProSubscription(plan: string | null | undefined, status: string | null | undefined) {
  return plan === 'pro' && !!status && ACTIVE_STATUSES.has(status);
}

export async function assertOrgHasProPlan(
  service: ReturnType<typeof getServiceClient>,
  orgId: string,
  feature = 'This feature',
): Promise<void> {
  const { data, error } = await service
    .from('organizations')
    .select('plan, subscription_status')
    .eq('id', orgId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Organization not found');
  if (!isProSubscription(data.plan as string, data.subscription_status as string)) {
    throw new Error(`${feature} requires the Pro plan`);
  }
}

/** Billing and connections are for the owner and admins. */
export async function assertWorkspaceAdmin(
  service: ReturnType<typeof getServiceClient>,
  userId: string,
  orgId: string,
  message = 'Only organization owners and admins can manage billing',
): Promise<void> {
  const [{ data: org }, { data: member }] = await Promise.all([
    service.from('organizations').select('owner_id').eq('id', orgId).maybeSingle(),
    service.from('organization_members').select('role').eq('organization_id', orgId).eq('user_id', userId).maybeSingle(),
  ]);
  if (org?.owner_id === userId || ['owner', 'admin'].includes(member?.role as string)) return;
  throw new Error(message);
}
