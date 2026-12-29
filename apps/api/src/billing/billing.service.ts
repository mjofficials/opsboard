import { ForbiddenException, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { PLAN_NAMES, PLANS } from './plans.js';
import { RazorpayService } from './razorpay.service.js';
import { SubscriptionsService } from './subscriptions.service.js';

const limitReached = (message: string) =>
  new ForbiddenException({ statusCode: 403, code: 'PLAN_LIMIT_REACHED', message });

/**
 * Limits only block adding more. An organization that is over them, for example after
 * a downgrade, keeps everything it has.
 */
@Injectable()
export class BillingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly razorpay: RazorpayService,
    private readonly subscriptionsService: SubscriptionsService,
  ) {}

  async getOverview(organizationId: string) {
    // First, because it can change the plan
    const { plan: lastKnownPlan } = await this.findLimits(organizationId);
    const subscription = await this.subscriptionsService.getCurrent(organizationId, lastKnownPlan);

    const [{ plan }, proPrice, projects, members] = await Promise.all([
      this.findLimits(organizationId),
      this.razorpay.getProPrice(),
      this.countProjects(organizationId),
      this.countMembersAndInvites(organizationId),
    ]);
    return {
      plan,
      usage: { projects, members },
      plans: PLANS,
      /** null when payments are not available */
      proPrice,
      testMode: this.razorpay.isTestMode,
      subscription,
    };
  }

  async assertCanAddProject(organizationId: string) {
    const { plan, maxProjects } = await this.findLimits(organizationId);
    if (maxProjects !== null && await this.countProjects(organizationId) >= maxProjects) {
      throw limitReached(`The ${PLAN_NAMES[plan]} plan is limited to ${maxProjects} projects.`);
    }
  }

  async assertCanInvite(organizationId: string) {
    const { plan, maxMembers } = await this.findLimits(organizationId);
    if (maxMembers !== null && await this.countMembersAndInvites(organizationId) >= maxMembers) {
      throw limitReached(`The ${PLAN_NAMES[plan]} plan is limited to ${maxMembers} members, including open invitations.`);
    }
  }

  /** For accepting an invite, which already holds a place. The plan may have changed since it was sent. */
  async assertCanJoin(organizationId: string) {
    const { maxMembers } = await this.findLimits(organizationId);
    if (maxMembers === null) return;
    const members = await this.prisma.organizationMember.count({ where: { organizationId, status: 'ACCEPTED' } });
    if (members >= maxMembers) throw limitReached('This organization has reached the member limit of its plan.');
  }

  private async findLimits(organizationId: string) {
    const current = await this.subscriptionsService.getPlan(organizationId);
    return PLANS.find(({ plan }) => plan === current) ?? PLANS[0];
  }

  private countProjects(organizationId: string) {
    return this.prisma.project.count({ where: { organizationId } });
  }

  private countMembersAndInvites(organizationId: string) {
    const openInvite: Prisma.OrganizationMemberWhereInput = {
      status: 'PENDING',
      OR: [{ inviteExpiresAt: null }, { inviteExpiresAt: { gt: new Date() } }],
    };
    return this.prisma.organizationMember.count({
      where: { organizationId, OR: [{ status: 'ACCEPTED' }, openInvite] },
    });
  }
}
