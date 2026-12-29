import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';

export interface RemoteSubscription {
  id: string;
  /** created, authenticated, active, pending, halted, paused, cancelled, completed or expired */
  status: string;
  /** In seconds. Empty until the first payment */
  current_end?: number | null;
  /** In seconds */
  created_at: number;
}

export interface Price {
  /** In the smallest unit, such as paise */
  amount: number;
  currency: string;
}

const TIMEOUT = 10_000;
/** Razorpay needs an end. This is the most it allows: ten years of monthly payments. */
const MONTHS = 120;

/** Everything that is specific to Razorpay, so that another provider could take its place. */
@Injectable()
export class RazorpayService {
  private readonly logger = new Logger(RazorpayService.name);
  private proPrice?: Price;

  constructor(private readonly configService: ConfigService) {}

  get keyId() {
    return this.setting('RAZORPAY_KEY_ID');
  }

  get isConfigured() {
    return !!(this.keyId && this.setting('RAZORPAY_KEY_SECRET') && this.setting('RAZORPAY_PRO_PLAN_ID'));
  }

  get isTestMode() {
    return this.keyId.startsWith('rzp_test_');
  }

  /** The price set in Razorpay, or null if it is not available. */
  async getProPrice(): Promise<Price | null> {
    if (!this.isConfigured) return null;
    try {
      if (!this.proPrice) {
        const { item } = await this.request<{ item: Price }>('GET', `/plans/${this.setting('RAZORPAY_PRO_PLAN_ID')}`);
        this.proPrice = { amount: item.amount, currency: item.currency };
      }
      return this.proPrice;
    } catch {
      return null; // already logged, and the page is still useful without it
    }
  }

  createSubscription(organizationId: string) {
    return this.request<RemoteSubscription>('POST', '/subscriptions', {
      plan_id: this.setting('RAZORPAY_PRO_PLAN_ID'),
      total_count: MONTHS,
      notes: { organizationId },
    });
  }

  getSubscription(id: string) {
    return this.request<RemoteSubscription>('GET', `/subscriptions/${id}`);
  }

  /** At once: Razorpay does not show whether it will really cancel at the end of the month. */
  cancelSubscription(id: string) {
    return this.request<RemoteSubscription>('POST', `/subscriptions/${id}/cancel`, { cancel_at_cycle_end: false });
  }

  isPaymentSignatureValid(paymentId: string, subscriptionId: string, signature: string) {
    return this.isSignatureValid(`${paymentId}|${subscriptionId}`, signature, this.setting('RAZORPAY_KEY_SECRET'));
  }

  isWebhookSignatureValid(body: Buffer, signature: string) {
    return this.isSignatureValid(body, signature, this.setting('RAZORPAY_WEBHOOK_SECRET'));
  }

  private isSignatureValid(content: string | Buffer, signature: string, secret: string) {
    if (!secret) return false; // anyone could sign with an empty secret
    const expected = Buffer.from(createHmac('sha256', secret).update(content).digest('hex'));
    const actual = Buffer.from(signature);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }

  private setting(name: string) {
    return this.configService.get<string>(name) ?? '';
  }

  private async request<T>(method: 'GET' | 'POST', path: string, body?: object): Promise<T> {
    const credentials = Buffer.from(`${this.keyId}:${this.setting('RAZORPAY_KEY_SECRET')}`).toString('base64');
    let problem: string;
    try {
      const response = await fetch(`https://api.razorpay.com/v1${path}`, {
        method,
        headers: { Authorization: `Basic ${credentials}`, 'Content-Type': 'application/json' },
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT),
      });
      const answer = await response.json() as T & { error?: { description?: string } };
      if (response.ok) return answer;
      problem = `${response.status} ${answer.error?.description ?? ''}`;
    } catch (error) {
      problem = String(error);
    }
    this.logger.error(`${method} ${path} failed: ${problem}`);
    throw new BadGatewayException('The payment service is not available right now. Please try again later.');
  }
}
