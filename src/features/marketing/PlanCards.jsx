import { Link } from 'react-router-dom';
import { PlanCard } from '@/components/billing/PlanCard';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/AuthContext';
import { PLANS } from '@/lib/plans';
import { MarketingCta } from './MarketingNav';

export function PlanCards({ headingLevel = 'h3' }) {
  const { isAuthenticated } = useAuth();
  return (
    <div className="grid gap-5 md:grid-cols-2">
      {Object.values(PLANS).map((plan) => {
        const variant = plan.highlighted ? 'dark' : 'outline';
        return (
          <PlanCard key={plan.id} plan={plan} headingLevel={headingLevel}>
            {isAuthenticated
              ? <Button size="lg" variant={variant} className="w-full" asChild><Link to={`/app/settings/account?tab=billing&plan=${plan.id}`}>Choose {plan.name}</Link></Button>
              : <MarketingCta variant={variant} className="w-full" />}
          </PlanCard>
        );
      })}
    </div>
  );
}
