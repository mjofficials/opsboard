import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import BillingPage from '@/app/(dashboard)/settings/billing/page';
import type { UserRole } from '@/features/auth/types';
import { fail, fakeApi } from './fakeApi';
import { person, renderPage, signIn } from './render';

const billing = (changes = {}) => ({
  plan: 'FREE',
  usage: { projects: 1, members: 1 },
  plans: [
    { plan: 'FREE', maxProjects: 3, maxMembers: 5 },
    { plan: 'PRO', maxProjects: null, maxMembers: 25 },
    { plan: 'ENTERPRISE', maxProjects: null, maxMembers: null },
  ],
  proPrice: { amount: 49900, currency: 'INR' },
  testMode: true,
  subscription: null,
  ...changes,
});
const pro = (subscription = {}) => billing({
  plan: 'PRO',
  subscription: { status: 'active', currentPeriodEnd: '2027-01-29T12:00:00', cancelAtPeriodEnd: false, ...subscription },
});
const CHECKOUT = { keyId: 'rzp_test_key', subscriptionId: 'sub_1' };

/** Stands in for the payment window that Razorpay's script adds to the page. */
interface WindowOptions {
  key: string;
  subscription_id: string;
  handler: (payment: object) => void;
  modal: { ondismiss: () => void };
}
let paymentWindow: WindowOptions | undefined;

beforeEach(() => {
  paymentWindow = undefined;
  vi.stubGlobal('Razorpay', class {
    constructor(private options: WindowOptions) {}
    open() { paymentWindow = this.options; }
  });
});
afterEach(() => vi.unstubAllGlobals());

function open(routes: Record<string, unknown>, role: UserRole = 'OWNER') {
  const api = fakeApi(routes);
  signIn(person(role));
  return { api, ui: renderPage(<BillingPage />) };
}

describe('upgrading to Pro', () => {
  it('shows the price, and that no real money is used', async () => {
    open({ 'GET /billing': billing() });
    expect(await screen.findByText('₹499 per month')).toBeInTheDocument();
    expect(screen.getByText(/This is a demo, so no real money is charged/)).toBeInTheDocument();
    // Razorpay asks for a code that it never sends for test cards
    expect(screen.getByText(/any 6 digits as the OTP/)).toBeInTheDocument();
  });

  it('does not call it a demo with real payments', async () => {
    open({ 'GET /billing': billing({ testMode: false }) });
    await screen.findByText('₹499 per month');
    expect(screen.queryByText(/This is a demo/)).not.toBeInTheDocument();
  });

  it('opens the payment window, and confirms the payment with the API', async () => {
    let paid = false;
    const { api, ui } = open({
      'GET /billing': () => (paid ? pro() : billing()),
      'POST /billing/checkout': CHECKOUT,
      'POST /billing/confirm': () => { paid = true; return {}; },
    });
    await ui.click(await screen.findByRole('button', { name: 'Upgrade to Pro' }));
    await waitFor(() => expect(paymentWindow).toMatchObject({ key: 'rzp_test_key', subscription_id: 'sub_1' }));
    expect(api.sent('POST /billing/confirm')).toEqual([]);

    await act(async () => paymentWindow!.handler({ razorpay_payment_id: 'pay_1', razorpay_signature: 'sig' }));
    expect(await screen.findByText('You are now on the Pro plan')).toBeInTheDocument();
    expect(api.sent('POST /billing/confirm')).toMatchObject([{ body: { paymentId: 'pay_1', signature: 'sig' } }]);
    expect(await screen.findByText('Renews on 29-01-2027.')).toBeInTheDocument();
  });

  it('can be tried again after closing the payment window', async () => {
    const { api, ui } = open({ 'GET /billing': billing(), 'POST /billing/checkout': CHECKOUT });
    const button = await screen.findByRole('button', { name: 'Upgrade to Pro' });
    await ui.click(button);
    await waitFor(() => expect(paymentWindow).toBeDefined());
    act(() => paymentWindow!.modal.ondismiss());

    await waitFor(() => expect(button).toBeEnabled());
    expect(api.sent('POST /billing/confirm')).toEqual([]);
  });

  it('shows why it could not start', async () => {
    const { ui } = open({ 'GET /billing': billing(), 'POST /billing/checkout': fail(409, 'This organization already has a paid plan') });
    await ui.click(await screen.findByRole('button', { name: 'Upgrade to Pro' }));
    expect(await screen.findByText('This organization already has a paid plan')).toBeInTheDocument();
  });

  it.each([
    ['an admin', 'ADMIN', billing()], ['someone already on Pro', 'OWNER', pro()],
    ['anyone when payments are not set up', 'OWNER', billing({ proPrice: null })],
  ] as const)('is not offered to %s', async (_, role, answer) => {
    open({ 'GET /billing': answer }, role);
    await screen.findByRole('list', { name: 'Plans' });
    expect(screen.queryByRole('button', { name: 'Upgrade to Pro' })).not.toBeInTheDocument();
  });
});

describe('cancelling Pro', () => {
  it('happens only after confirming, and says how long Pro stays', async () => {
    let cancelled = false;
    const { api, ui } = open({
      'GET /billing': () => pro({ cancelAtPeriodEnd: cancelled }),
      'POST /billing/cancel': () => { cancelled = true; return {}; },
    });
    await ui.click(await screen.findByRole('button', { name: 'Cancel subscription' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(api.sent('POST /billing/cancel')).toEqual([]);
    await ui.click(within(dialog).getByRole('button', { name: 'Cancel subscription' }));

    expect(await screen.findByText('Cancelled. Pro stays available until 29-01-2027.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel subscription' })).not.toBeInTheDocument();
  });

  it('is not offered to an admin', async () => {
    open({ 'GET /billing': pro() }, 'ADMIN');
    await screen.findByText('Renews on 29-01-2027.');
    expect(screen.queryByRole('button', { name: 'Cancel subscription' })).not.toBeInTheDocument();
  });
});

it('warns about a failed payment', async () => {
  open({ 'GET /billing': pro({ status: 'pending' }) });
  expect(await screen.findByText(/The last payment failed/)).toBeInTheDocument();
});
