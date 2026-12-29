export type Plan = 'FREE' | 'PRO' | 'ENTERPRISE';

export interface PlanLimits {
  plan: Plan;
  /** null means no limit */
  maxProjects: number | null;
  maxMembers: number | null;
}

export interface BillingOverview {
  plan: Plan;
  /** Open invitations count as members */
  usage: { projects: number; members: number };
  plans: PlanLimits[];
  /** In the smallest unit, such as paise. null when payments are not available */
  proPrice: { amount: number; currency: string } | null;
  /** Payments use test cards and no real money */
  testMode: boolean;
  subscription: { status: string; currentPeriodEnd: string | null; cancelAtPeriodEnd: boolean } | null;
}
