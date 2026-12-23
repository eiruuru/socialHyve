import { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { useAuth } from './AuthContext';
import { supabase } from './supabase';
import { bootstrapPlatformAdmin } from './admin';
import { readStart, writeStart } from './startCache';
import {
  canUseCanva as planCanUseCanva,
  canUseClientMembers as planCanUseClientMembers,
  canUseTeamFeatures as planCanUseTeamFeatures,
  isProPlan,
  isActiveSubscription,
} from './plans';

const MembershipContext = createContext(null);

export const PENDING_INVITE_KEY = 'socialhyve_pending_invite';
const PENDING_INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function savePendingInvite(type, token) {
  const payload = {
    type,
    token,
    savedAt: Date.now(),
  };
  window.localStorage.setItem(PENDING_INVITE_KEY, JSON.stringify(payload));
  window.sessionStorage.removeItem(PENDING_INVITE_KEY);
}

export function loadPendingInvite() {
  try {
    const raw = window.localStorage.getItem(PENDING_INVITE_KEY)
      || window.sessionStorage.getItem(PENDING_INVITE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (!parsed?.token || !parsed?.type) return null;

    const savedAt = parsed.savedAt || 0;
    if (savedAt && Date.now() - savedAt > PENDING_INVITE_TTL_MS) {
      clearPendingInvite();
      return null;
    }

    if (!parsed.savedAt) {
      savePendingInvite(parsed.type, parsed.token);
    }

    return parsed;
  } catch {
    return null;
  }
}

export function clearPendingInvite() {
  window.localStorage.removeItem(PENDING_INVITE_KEY);
  window.sessionStorage.removeItem(PENDING_INVITE_KEY);
}

function deriveCapabilities(orgRole, clientMemberships, billing = {}) {
  const isClientOnly = !orgRole && clientMemberships.length > 0;
  const isOwnerOrAdmin = orgRole === 'owner' || orgRole === 'admin';
  const isManager = orgRole === 'manager';
  const isOrgTeam = !!orgRole;

  const plan = billing.plan ?? null;
  const subscriptionStatus = billing.subscription_status ?? 'none';
  const hasActivePlan = isActiveSubscription(subscriptionStatus);
  const isPro = isProPlan(plan, subscriptionStatus);
  const canUseTeam = planCanUseTeamFeatures(plan, subscriptionStatus);
  const canUseClientMembers = planCanUseClientMembers(plan, subscriptionStatus);
  const canUseCanva = planCanUseCanva(plan, subscriptionStatus);

  return {
    orgRole,
    organizationId: billing.organizationId ?? null,
    clientMemberships,
    isClientOnly,
    isOrgTeam,
    isManager,
    isOwnerOrAdmin,
    canManageTeam: isOwnerOrAdmin,
    canManageClients: isOwnerOrAdmin || orgRole === 'editor',
    canAssignManagers: isOwnerOrAdmin && canUseTeam,
    plan,
    subscriptionStatus,
    hasActivePlan,
    isPro,
    canUseTeam,
    canUseClientMembers,
    canUseCanva,
    isPlatformAdmin: billing.isPlatformAdmin ?? false,
    roleLabel: isClientOnly
      ? clientMemberships[0]?.role || 'client'
      : orgRole || null,
  };
}

const PLAN_COLUMNS = 'id, plan, subscription_status, subscription_current_period_end';

async function loadMembership(userId) {
  const [{ data: orgMembers, error }, { data: ownedOrgs }, { data: clientMembers }, { data: adminRow }] = await Promise.all([
    supabase
      .from('organization_members')
      .select(`role, organization_id, organizations(${PLAN_COLUMNS})`)
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
    supabase
      .from('organizations')
      .select(PLAN_COLUMNS)
      .eq('owner_id', userId)
      .order('created_at', { ascending: true })
      .limit(1),
    supabase
      .from('client_members')
      .select('client_id, role, clients(id, name)')
      .eq('user_id', userId),
    supabase
      .from('platform_admins')
      .select('user_id')
      .eq('user_id', userId)
      .maybeSingle(),
  ]);
  if (error) throw error;

  const member = orgMembers?.find((row) => row.role === 'owner') || orgMembers?.[0];
  const org = member ? member.organizations : ownedOrgs?.[0];
  return {
    orgRole: member?.role || (org ? 'owner' : null),
    clientMemberships: (clientMembers || []).map((row) => ({
      clientId: row.client_id,
      role: row.role,
      name: row.clients?.name,
    })),
    billing: {
      ...org,
      organizationId: org?.id ?? member?.organization_id ?? null,
      isPlatformAdmin: !!adminRow,
    },
  };
}

const NOBODY = { orgRole: null, clientMemberships: [], billing: {} };

export function MembershipProvider({ children }) {
  const userId = useAuth().user?.id;
  const [facts, setFacts] = useState(() => readStart('membership', userId));
  const [loading, setLoading] = useState(!facts);

  const refresh = useCallback(async () => {
    const next = userId ? await loadMembership(userId) : NOBODY;
    setFacts(next);
    setLoading(false);
    writeStart('membership', userId, next);
    return next;
  }, [userId]);

  useEffect(() => {
    refresh()
      .then(async (found) => {
        // A new platform owner gets their rights on the first visit. Nobody waits for this.
        if (found.billing.isPlatformAdmin) return;
        const result = await bootstrapPlatformAdmin().catch(() => null);
        if (result?.isPlatformAdmin) await refresh();
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [refresh]);

  const value = useMemo(
    () => {
      const { orgRole, clientMemberships, billing } = facts || NOBODY;
      return { ...deriveCapabilities(orgRole, clientMemberships, billing), loading, refreshMembership: refresh };
    },
    [facts, loading, refresh],
  );

  return (
    <MembershipContext.Provider value={value}>
      {children}
    </MembershipContext.Provider>
  );
}

export function useMembership() {
  const ctx = useContext(MembershipContext);
  if (!ctx) {
    return {
      orgRole: null,
      organizationId: null,
      clientMemberships: [],
      isClientOnly: false,
      isOrgTeam: false,
      isManager: false,
      canManageTeam: false,
      canManageClients: false,
      canAssignManagers: false,
      isOwnerOrAdmin: false,
      plan: null,
      subscriptionStatus: 'none',
      hasActivePlan: false,
      isPro: false,
      canUseTeam: false,
      canUseClientMembers: false,
      canUseCanva: false,
      isPlatformAdmin: false,
      roleLabel: null,
      loading: false,
      refreshMembership: async () => {},
    };
  }
  return ctx;
}
