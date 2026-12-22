import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useMembership } from '@/lib/membershipContext';
import { PLANS } from '@/lib/plans';

export function UpgradeToProBanner({ feature = 'This' }) {
  const { isPro, isOwnerOrAdmin } = useMembership();
  if (isPro) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-honey-light px-4 py-3">
      <p><strong>{feature}</strong> comes with Pro, ${PLANS.pro.price} a month.{isOwnerOrAdmin ? '' : ' Ask your admin to move up.'}</p>
      {isOwnerOrAdmin ? <Button size="sm" variant="dark" asChild><Link to="/app/settings/account?tab=billing">See the plans</Link></Button> : null}
    </div>
  );
}
