import { WAITLIST_EMAIL } from '@/lib/siteConfig';

export const PLAN_IDS = {
  STARTER: 'starter',
  PRO: 'pro',
};

export const SUBSCRIPTION_STATUS = {
  NONE: 'none',
  TRIALING: 'trialing',
  ACTIVE: 'active',
  PAST_DUE: 'past_due',
  CANCELED: 'canceled',
};

/**
 * Prices must match the Creem products. Limits must match supabase/migrations/057_plan_limits.sql,
 * which is what enforces them.
 */
export const PLANS = {
  [PLAN_IDS.STARTER]: {
    id: PLAN_IDS.STARTER,
    name: 'Starter',
    price: 9,
    limits: { clients: 3, team: 1 },
    description: 'For one person looking after a few brands.',
    features: [
      'Up to 3 clients',
      'Posts, Reels and Stories for Facebook and Instagram',
      'Calendar, board and grid preview',
      'Review links your clients open without a login',
      'AI captions in each client\'s voice',
    ],
  },
  [PLAN_IDS.PRO]: {
    id: PLAN_IDS.PRO,
    name: 'Pro',
    price: 18,
    limits: { clients: 10, team: 5 },
    description: 'For a team, with clients who log in.',
    features: [
      'Up to 10 clients',
      '5 people on your team, each with a role',
      'Client logins, as many as you like',
      'Canva designs straight into posts',
      'Everything in Starter',
    ],
    highlighted: true,
  },
};

export const SUPPORT_EMAIL = WAITLIST_EMAIL;

export function isActiveSubscription(status) {
  return status === SUBSCRIPTION_STATUS.ACTIVE || status === SUBSCRIPTION_STATUS.TRIALING;
}

export function isProPlan(plan, status) {
  return plan === PLAN_IDS.PRO && isActiveSubscription(status);
}

export function canUseTeamFeatures(plan, status) {
  return isProPlan(plan, status);
}

export function canUseClientMembers(plan, status) {
  return isProPlan(plan, status);
}

export function canUseCanva(plan, status) {
  return isProPlan(plan, status);
}

export function getPlanLabel(plan) {
  if (plan === PLAN_IDS.PRO) return PLANS[PLAN_IDS.PRO].name;
  if (plan === PLAN_IDS.STARTER) return PLANS[PLAN_IDS.STARTER].name;
  return 'No plan';
}
