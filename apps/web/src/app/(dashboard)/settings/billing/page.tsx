'use client';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { SubscriptionCard } from '@/features/billing/components/SubscriptionCard';
import { useBilling } from '@/features/billing/hooks/useBilling';
import { BillingOverview, PlanLimits } from '@/features/billing/types';
import { toTitleCase } from '@/lib/utils';

function describePlan({ maxProjects, maxMembers }: PlanLimits) {
  if (maxProjects === null && maxMembers === null) return 'Unlimited projects and members';
  const projects = maxProjects === null ? 'Unlimited projects' : `Up to ${maxProjects} projects`;
  const members = maxMembers === null ? 'unlimited members' : `${maxProjects === null ? 'up to ' : ''}${maxMembers} members`;
  return `${projects} and ${members}`;
}

/** Such as "₹499", with decimals only when there are any. */
function formatPrice({ amount, currency }: NonNullable<BillingOverview['proPrice']>) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency, trailingZeroDisplay: 'stripIfInteger' }).format(amount / 100);
}

function Usage({ label, used, max }: { label: string; used: number; max: number | null }) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span className="text-muted-foreground">{max === null ? `${used}, no limit` : `${used} of ${max}`}</span>
      </div>
      {max !== null && (
        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <div
            className={`h-full rounded-full ${used >= max ? 'bg-destructive' : 'bg-primary'}`}
            style={{ width: `${Math.min(100, (used / max) * 100)}%` }}
          />
        </div>
      )}
    </div>
  );
}

export default function BillingPage() {
  const { user } = useAuth();
  const { data: billing, isLoading } = useBilling();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  const current = billing?.plans.find(({ plan }) => plan === billing.plan);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Billing</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Your organization&apos;s plan and how much of it you use.
        </p>
      </div>

      {!billing || !current ? (
        <p className="text-sm text-destructive">Could not load your billing details. Please try again.</p>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Usage</CardTitle>
              <CardDescription>Open invitations count as members until they expire.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Usage label="Projects" used={billing.usage.projects} max={current.maxProjects} />
              <Usage label="Members" used={billing.usage.members} max={current.maxMembers} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Plans</CardTitle>
            </CardHeader>
            <CardContent className="@container">
              <ul aria-label="Plans" className="grid grid-cols-1 gap-3 @md:grid-cols-3">
                {billing.plans.map((plan) => {
                  const isCurrent = plan.plan === billing.plan;
                  return (
                    <li
                      key={plan.plan}
                      className={`rounded-lg border p-4 ${isCurrent ? 'border-primary bg-accent' : 'border-border'}`}
                    >
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold">{toTitleCase(plan.plan)}</span>
                        {isCurrent && <Badge variant="secondary">Current plan</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground">{describePlan(plan)}</p>
                      {plan.plan === 'PRO' && billing.proPrice && (
                        <p className="mt-2 text-sm font-medium">{formatPrice(billing.proPrice)} per month</p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>

          <SubscriptionCard billing={billing} isOwner={user?.role === 'OWNER'} />
        </>
      )}
    </div>
  );
}
