import { BadRequestException, ConflictException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { Prisma, type PlanType, type Subscription } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { RazorpayService, type RemoteSubscription } from './razorpay.service.js';

/** Paid for. While `pending`, Razorpay is still retrying a failed payment. */
const LIVE = ['authenticated', 'active', 'pending'];
/** Can no longer charge anyone. */
const ENDED = ['cancelled', 'completed', 'expired'];

/**
 * How long an unpaid subscription is used again, so that two open tabs cannot both be paid.
 * Later it is replaced, because it keeps the price and payment methods from when it was created.
 */
const REUSE_UNPAID_FOR = 15 * 60 * 1000;

const nothingToCancel = () => new ConflictException('There is no subscription to cancel');

function planFor({ status, cancelAtPeriodEnd, currentPeriodEnd }: Subscription): PlanType | undefined {
  if (LIVE.includes(status)) return 'PRO';
  // Cancelled during a month that was paid for
  if (cancelAtPeriodEnd && currentPeriodEnd && currentPeriodEnd > new Date()) return 'PRO';
  if (status === 'created') return undefined; // not paid yet, or not processed yet
  return 'FREE';
}

/**
 * Razorpay decides what the status is. Every change here asks it for the current status
 * instead of trusting a message, so late or repeated webhooks do no harm.
 */
@Injectable()
export class SubscriptionsService {
  private readonly logger = new Logger(SubscriptionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly razorpay: RazorpayService,
  ) {}

  /** For the billing page. Catches up with Razorpay first if a webhook seems to be missing. */
  async getCurrent(organizationId: string, plan: PlanType) {
    let subscription = await this.find(organizationId);
    if (!subscription) return null;

    const isPeriodOver = !!subscription.currentPeriodEnd && subscription.currentPeriodEnd < new Date();
    if ((LIVE.includes(subscription.status) && isPeriodOver) || (subscription.status === 'created' && plan === 'PRO')) {
      try {
        subscription = await this.sync(subscription);
      } catch (error) {
        this.logger.warn(`Showing the last known subscription: ${String(error)}`);
      }
    }
    const { status, currentPeriodEnd, cancelAtPeriodEnd } = subscription;
    return { status, currentPeriodEnd, cancelAtPeriodEnd };
  }

  /** Prepares a payment. Nothing changes for the organization until it has been paid. */
  async startCheckout(organizationId: string) {
    if (!this.razorpay.isConfigured) throw new ServiceUnavailableException('Payments are not set up');

    if (await this.getPlan(organizationId) !== 'FREE') {
      throw new ConflictException('This organization already has a paid plan');
    }

    const existing = await this.find(organizationId);
    if (existing && !ENDED.includes(existing.status)) {
      const remote = await this.razorpay.getSubscription(existing.razorpaySubscriptionId);
      const { status } = await this.apply(existing, remote);
      if (LIVE.includes(status)) throw new ConflictException('This organization already has a paid plan');
      if (status === 'created' && Date.now() - remote.created_at * 1000 < REUSE_UNPAID_FOR) return this.checkoutFor(existing.razorpaySubscriptionId);
      if (!ENDED.includes(status)) {
        // Otherwise it could still be paid, or start charging again, next to the new one
        await this.razorpay.cancelSubscription(existing.razorpaySubscriptionId);
      }
    }

    const { id, status } = await this.razorpay.createSubscription(organizationId);
    await this.store(organizationId, existing, { razorpaySubscriptionId: id, status, currentPeriodEnd: null, cancelAtPeriodEnd: false });
    return this.checkoutFor(id);
  }

  /** Called right after paying, so that people do not have to wait for the webhook. */
  async confirmPayment(organizationId: string, paymentId: string, signature: string) {
    const subscription = await this.find(organizationId);
    if (!subscription || !this.razorpay.isPaymentSignatureValid(paymentId, subscription.razorpaySubscriptionId, signature)) {
      throw new BadRequestException('This payment could not be verified');
    }
    const { status } = await this.sync(subscription);
    // The signature proves the payment, even if Razorpay has not finished processing it
    if (status === 'created') await this.setPlan(organizationId, 'PRO');
  }

  /** Stops the payments at once. Pro stays until the end of the month that was paid for. */
  async cancel(organizationId: string) {
    const stored = await this.find(organizationId);
    if (!stored || !LIVE.includes(stored.status) || stored.cancelAtPeriodEnd) throw nothingToCancel();
    // First catch up, in case another month has been paid since
    const subscription = await this.sync(stored);
    if (!LIVE.includes(subscription.status)) throw nothingToCancel();

    const isMonthPaid = subscription.status === 'active' && !!subscription.currentPeriodEnd;
    // Before cancelling, because the webhook about it can arrive right away and must not end Pro
    if (isMonthPaid) await this.setCancelAtPeriodEnd(subscription, true);
    let remote: RemoteSubscription;
    try {
      remote = await this.razorpay.cancelSubscription(subscription.razorpaySubscriptionId);
    } catch (error) {
      if (isMonthPaid) await this.setCancelAtPeriodEnd(subscription, false);
      throw error;
    }
    await this.apply({ ...subscription, cancelAtPeriodEnd: isMonthPaid }, remote);
  }

  /** The plan that counts now. Ends Pro when a cancelled subscription's last paid month is over. */
  async getPlan(organizationId: string): Promise<PlanType> {
    const organization = await this.prisma.organization.findUnique({ where: { id: organizationId }, select: { plan: true } });
    const plan = organization?.plan ?? 'FREE';
    if (plan !== 'PRO') return plan;

    const subscription = await this.find(organizationId);
    if (!subscription?.cancelAtPeriodEnd || planFor(subscription) !== 'FREE') return plan;
    await this.setPlan(organizationId, 'FREE');
    // Done with, so that it does not end a Pro plan that is given by hand later
    await this.setCancelAtPeriodEnd(subscription, false);
    return 'FREE';
  }

  /** Must succeed before an organization is deleted, or its owner would keep paying. */
  async stopBeforeDeletion(organizationId: string) {
    const subscription = await this.find(organizationId);
    if (!subscription || ENDED.includes(subscription.status)) return;
    const { status } = await this.razorpay.getSubscription(subscription.razorpaySubscriptionId);
    if (ENDED.includes(status)) return;
    await this.razorpay.cancelSubscription(subscription.razorpaySubscriptionId);
  }

  async handleWebhook(razorpaySubscriptionId: unknown) {
    if (typeof razorpaySubscriptionId !== 'string') return;
    const subscription = await this.prisma.subscription.findUnique({ where: { razorpaySubscriptionId } });
    if (subscription) await this.sync(subscription);
  }

  private find(organizationId: string) {
    return this.prisma.subscription.findUnique({ where: { organizationId } });
  }

  private checkoutFor(subscriptionId: string) {
    return { keyId: this.razorpay.keyId, subscriptionId };
  }

  private async sync(subscription: Subscription) {
    return this.apply(subscription, await this.razorpay.getSubscription(subscription.razorpaySubscriptionId));
  }

  /** Copies the state that Razorpay sent, and changes the plan to match. */
  private async apply(subscription: Subscription, { status, current_end }: RemoteSubscription): Promise<Subscription> {
    const { organizationId, razorpaySubscriptionId, cancelAtPeriodEnd } = subscription;
    const remoteEnd = current_end ? new Date(current_end * 1000) : null;
    // Once cancelled, the paid month must not change any more
    const isEndFixed = cancelAtPeriodEnd && ENDED.includes(status) && !!subscription.currentPeriodEnd;
    const data = { status, currentPeriodEnd: isEndFixed ? subscription.currentPeriodEnd : remoteEnd };
    // The id too, in case a new subscription has replaced this one in the meantime
    await this.prisma.subscription.update({ where: { organizationId, razorpaySubscriptionId }, data });
    const current = { ...subscription, ...data };
    const plan = planFor(current);
    if (plan) await this.setPlan(organizationId, plan);
    return current;
  }

  private setCancelAtPeriodEnd({ organizationId, razorpaySubscriptionId }: Subscription, cancelAtPeriodEnd: boolean) {
    return this.prisma.subscription.update({ where: { organizationId, razorpaySubscriptionId }, data: { cancelAtPeriodEnd } });
  }

  /** Enterprise is set by hand, so payments never change it. */
  private setPlan(organizationId: string, plan: PlanType) {
    return this.prisma.organization.updateMany({
      where: { id: organizationId, OR: [{ plan: null }, { plan: { not: 'ENTERPRISE' } }] },
      data: { plan },
    });
  }

  /** Fails if someone else started a checkout at the same time, so that only one can be paid. */
  private async store(
    organizationId: string,
    existing: Subscription | null,
    data: Pick<Subscription, 'razorpaySubscriptionId' | 'status' | 'currentPeriodEnd' | 'cancelAtPeriodEnd'>,
  ) {
    const conflict = new ConflictException('Someone else just started an upgrade. Please try again.');
    if (existing) {
      const { razorpaySubscriptionId } = existing;
      const { count } = await this.prisma.subscription.updateMany({ where: { organizationId, razorpaySubscriptionId }, data });
      if (count === 0) throw conflict;
      return;
    }
    try {
      await this.prisma.subscription.create({ data: { organizationId, ...data } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw conflict;
      throw error;
    }
  }
}
