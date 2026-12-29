import type { PlanType } from '@prisma/client';

export interface PlanLimits {
  plan: PlanType;
  /** null means no limit */
  maxProjects: number | null;
  maxMembers: number | null;
}

/** What each plan includes. The billing page reads this too, so it always matches. */
export const PLANS: PlanLimits[] = [
  { plan: 'FREE', maxProjects: 3, maxMembers: 5 },
  { plan: 'PRO', maxProjects: null, maxMembers: 25 },
  { plan: 'ENTERPRISE', maxProjects: null, maxMembers: null },
];

export const PLAN_NAMES: Record<PlanType, string> = { FREE: 'Free', PRO: 'Pro', ENTERPRISE: 'Enterprise' };
