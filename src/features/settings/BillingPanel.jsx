import { useEffect, useRef, useState } from 'react';
import { format } from 'date-fns';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PlanCard } from '@/components/billing/PlanCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { createCheckout, getOrganizationBilling, openBillingPortal } from '@/lib/billing';
import { useMembership } from '@/lib/membershipContext';
import { getPlanLabel, isActiveSubscription, PLAN_IDS, PLANS, SUPPORT_EMAIL } from '@/lib/plans';
import { showToast } from '@/lib/toast';

function statusLine({ billing, active }) {
  if (billing?.subscription_status === 'past_due') return 'The last payment did not go through. Update your card to keep your plan.';
  if (!active) return 'Pick a plan below. You can cancel any time.';
  if (billing.subscription_ends_at) return `Cancelled. Everything stays open until ${format(new Date(billing.subscription_ends_at), 'd MMMM yyyy')}.`;
  if (billing.creem_subscription_id && billing.subscription_current_period_end) return `Renews on ${format(new Date(billing.subscription_current_period_end), 'd MMMM yyyy')}.`;
  return 'Active, with nothing to pay.';
}

export function BillingPanel() {
  const { organizationId, isOwnerOrAdmin, refreshMembership } = useMembership();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const { confirm, dialog } = useConfirm();
  const [busy, setBusy] = useState(null);
  const planCheckoutStarted = useRef(false);

  const { data: billing, isLoading } = useQuery({
    queryKey: ['organization-billing', organizationId],
    queryFn: () => getOrganizationBilling(organizationId),
    enabled: !!organizationId && isOwnerOrAdmin,
  });
  const plan = billing?.plan;
  const active = isActiveSubscription(billing?.subscription_status);
  const paying = !!billing?.creem_subscription_id && (active || billing?.subscription_status === 'past_due');

  const reload = () => {
    queryClient.invalidateQueries({ queryKey: ['organization-billing', organizationId] });
    refreshMembership?.();
  };

  const choose = async (next) => {
    if (paying) {
      const { name, price } = PLANS[next];
      const ok = await confirm({
        title: `Move to ${name}?`,
        description: `It is $${price} a month from now on. What you already paid this month counts towards it.${next === PLAN_IDS.STARTER ? ' Your team, client logins and Canva stop working, but nothing is deleted.' : ''}`,
        confirmLabel: `Move to ${name}`,
      });
      if (!ok) return;
    }
    setBusy(next);
    try {
      const url = await createCheckout(next);
      if (url) {
        window.location.href = url;
        return;
      }
      showToast({ title: `You are on ${PLANS[next].name} now`, variant: 'success' });
      reload();
    } catch (err) {
      showToast({ title: 'Could not change the plan', description: /CREEM/.test(err.message) ? 'Online payments are not open yet. Write to us and we will set it up.' : err.message, variant: 'error' });
    }
    setBusy(null);
  };

  const manage = async () => {
    setBusy('portal');
    try {
      await openBillingPortal();
    } catch (err) {
      showToast({ title: 'Could not open billing', description: err.message, variant: 'error' });
      setBusy(null);
    }
  };

  useEffect(() => {
    if (searchParams.get('checkout') !== 'success') return;
    showToast({ title: 'Thank you, your plan is on its way', description: 'It can take a minute to show here.', variant: 'success' });
    reload();
    const next = new URLSearchParams(searchParams);
    next.delete('checkout');
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Coming from the pricing page with a plan already picked.
  useEffect(() => {
    const wanted = searchParams.get('plan');
    if (planCheckoutStarted.current || !wanted || isLoading || !isOwnerOrAdmin) return;
    planCheckoutStarted.current = true;
    const next = new URLSearchParams(searchParams);
    next.delete('plan');
    setSearchParams(next, { replace: true });
    if (PLANS[wanted] && !(active && plan === wanted)) choose(wanted);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, isLoading, isOwnerOrAdmin]);

  if (!isOwnerOrAdmin) return <p className="text-neutral-600">Only the owner and admins can see billing.</p>;
  if (isLoading) return <div className="h-40 rounded-[20px] bg-neutral-100" aria-label="Loading billing" />;

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-6">
          <div>
            <h2 className="font-display text-2xl font-semibold">{active || paying ? getPlanLabel(plan) : 'No plan yet'}</h2>
            <p className="mt-1 text-neutral-600">{statusLine({ billing, active })}</p>
          </div>
          {billing?.creem_customer_id ? (
            <Button variant="dark" onClick={manage} disabled={!!busy}>{busy === 'portal' ? 'Opening…' : 'Change card, get receipts or cancel'}</Button>
          ) : null}
        </CardContent>
      </Card>
      <div className="grid gap-5 md:grid-cols-2">
        {Object.values(PLANS).map((item) => {
          const current = active && plan === item.id;
          return (
            <PlanCard key={item.id} plan={item} headingLevel="h3">
              {current ? <p className="flex h-12 items-center font-semibold">This is your plan</p> : (
                <Button size="lg" className="w-full" variant={item.highlighted ? 'dark' : 'outline'} disabled={!!busy} onClick={() => choose(item.id)}>
                  {busy === item.id ? 'One moment…' : active ? `Move to ${item.name}` : `Choose ${item.name}`}
                </Button>
              )}
            </PlanCard>
          );
        })}
      </div>
      <p className="text-sm text-neutral-600">
        Prices are in US dollars, before tax. Payments go through Creem. More than 10 clients, or a question? Write to <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-honey-dark underline underline-offset-4">{SUPPORT_EMAIL}</a>.
      </p>
      {dialog}
    </div>
  );
}
