import { createHmac } from 'crypto';
import request from 'supertest';
import { createTestApp, ORG, type TestApp } from '../../test/test-app.js';

const sign = (text: string, secret: string) => createHmac('sha256', secret).update(text).digest('hex');
const PERIOD_END = 1_900_000_000; // in seconds, as Razorpay sends it

describe('Pro subscription', () => {
  let app: TestApp['app'];
  let prisma: TestApp['prisma'];
  let signInAs: TestApp['signInAs'];
  let call: TestApp['call'];
  /** What Razorpay says about the subscription */
  let remoteStatus: string;
  let remoteAgeInMinutes: number;
  const razorpay = vi.fn();

  const stored = (status: string | null, changes = {}) =>
    prisma.subscription.findUnique.mockResolvedValue(status && {
      organizationId: ORG, razorpaySubscriptionId: 'sub_1', status, currentPeriodEnd: null, cancelAtPeriodEnd: false, ...changes,
    });
  const sent = (method: string, path: string) =>
    razorpay.mock.calls.filter(([url, init]) => url === `https://api.razorpay.com/v1${path}` && (init.method ?? 'GET') === method);
  const planSetTo = () => prisma.organization.updateMany.mock.calls.map(([{ where, data }]) => [where.id, data.plan]);

  beforeEach(async () => {
    ({ app, prisma, signInAs, call } = await createTestApp());
    signInAs('OWNER');
    prisma.organization.findUnique.mockResolvedValue({ id: ORG, plan: 'FREE' });
    prisma.subscription.updateMany.mockResolvedValue({ count: 1 });
    remoteStatus = 'created';
    remoteAgeInMinutes = 1;
    razorpay.mockReset().mockImplementation(async (url: string) => {
      if (url.endsWith('/cancel')) remoteStatus = 'cancelled';
      const id = url.match(/subscriptions\/(\w+)/)?.[1] ?? 'sub_new';
      return Response.json({ id, status: remoteStatus, current_end: PERIOD_END, created_at: Date.now() / 1000 - remoteAgeInMinutes * 60 });
    });
    vi.stubGlobal('fetch', razorpay);
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    await app.close();
  });

  describe('checkout', () => {
    it('creates a subscription and returns what the payment window needs', async () => {
      stored(null);
      const { body } = await call('post', '/billing/checkout').expect(201);
      expect(body).toEqual({ keyId: 'rzp_test_key', subscriptionId: 'sub_new' });
      const [[, init]] = sent('POST', '/subscriptions');
      expect(JSON.parse(init.body)).toMatchObject({ plan_id: 'plan_pro', notes: { organizationId: ORG } });
      expect(init.headers.Authorization).toBe(`Basic ${Buffer.from('rzp_test_key:key-secret').toString('base64')}`);
      expect(prisma.subscription.create.mock.calls[0][0].data).toMatchObject({ organizationId: ORG, razorpaySubscriptionId: 'sub_new' });
      expect(planSetTo()).toEqual([]); // nothing has been paid yet
    });

    it('uses the unpaid subscription from an earlier try again', async () => {
      stored('created');
      const { body } = await call('post', '/billing/checkout').expect(201);
      expect(body.subscriptionId).toBe('sub_1');
      expect(sent('POST', '/subscriptions')).toEqual([]);
    });

    // Razorpay fixes the payment methods and price when a subscription is created
    it('replaces an unpaid subscription from a much earlier try', async () => {
      stored('created');
      remoteAgeInMinutes = 20;
      const { body } = await call('post', '/billing/checkout').expect(201);
      expect(body.subscriptionId).toBe('sub_new');
      expect(sent('POST', '/subscriptions/sub_1/cancel')).toHaveLength(1); // so that it cannot be paid as well
    });

    it('does not charge again when the earlier try was paid after all', async () => {
      stored('created');
      remoteStatus = 'active';
      await call('post', '/billing/checkout').expect(409);
      expect(planSetTo()).toEqual([[ORG, 'PRO']]);
      expect(sent('POST', '/subscriptions')).toEqual([]);
    });

    it.each(['active', 'pending'])('is refused while a subscription is %s', async status => {
      stored(status);
      remoteStatus = status;
      await call('post', '/billing/checkout').expect(409);
      expect(sent('POST', '/subscriptions')).toEqual([]);
    });

    it('starts a new subscription after one has ended', async () => {
      stored('cancelled');
      remoteStatus = 'cancelled';
      const { body } = await call('post', '/billing/checkout').expect(201);
      expect(body.subscriptionId).toBe('sub_new');
      expect(prisma.subscription.updateMany.mock.calls[0][0]).toMatchObject({
        where: { organizationId: ORG, razorpaySubscriptionId: 'sub_1' }, data: { razorpaySubscriptionId: 'sub_new', cancelAtPeriodEnd: false },
      });
    });

    it('cancels a halted subscription before starting a new one', async () => {
      stored('halted');
      remoteStatus = 'halted';
      await call('post', '/billing/checkout').expect(201);
      expect(sent('POST', '/subscriptions/sub_1/cancel')).toHaveLength(1);
    });

    it('is only for organizations on the Free plan', async () => {
      stored(null);
      prisma.organization.findUnique.mockResolvedValue({ id: ORG, plan: 'ENTERPRISE' });
      await call('post', '/billing/checkout').expect(409);
    });

    it('says so when Razorpay does not answer properly', async () => {
      stored(null);
      razorpay.mockImplementation(async () => Response.json({ error: { description: 'secret detail' } }, { status: 500 }));
      const { body } = await call('post', '/billing/checkout').expect(502);
      expect(body.message).toBe('The payment service is not available right now. Please try again later.');
    });
  });

  describe('after paying', () => {
    const confirm = (signature: string) => call('post', '/billing/confirm', { paymentId: 'pay_1', signature });
    const valid = sign('pay_1|sub_1', 'key-secret');

    it.each(['created', 'authenticated', 'active'])('a genuine payment unlocks Pro when Razorpay says %s', async status => {
      stored('created');
      remoteStatus = status;
      await confirm(valid).expect(201);
      expect(planSetTo()).toEqual([[ORG, 'PRO']]);
    });

    it.each([sign('pay_1|sub_1', 'wrong'), 'nonsense'])('a faked payment does not (%s)', async signature => {
      stored('created');
      await confirm(signature).expect(400);
      expect(planSetTo()).toEqual([]);
    });

    it('an old payment does not bring back a cancelled subscription', async () => {
      stored('cancelled');
      remoteStatus = 'cancelled';
      await confirm(valid).expect(201);
      expect(planSetTo()).not.toContainEqual([ORG, 'PRO']);
    });
  });

  describe('webhook', () => {
    const send = (id = 'sub_1', secret = 'webhook-secret') => {
      const body = JSON.stringify({ event: 'subscription.charged', payload: { subscription: { entity: { id, status: 'active' } } } });
      return request(app.getHttpServer()).post('/billing/webhook')
        .set('Content-Type', 'application/json').set('X-Razorpay-Signature', sign(body, secret)).send(body);
    };

    it.each([
      ['active', 'PRO'], ['authenticated', 'PRO'], ['pending', 'PRO'],
      ['halted', 'FREE'], ['paused', 'FREE'], ['cancelled', 'FREE'], ['completed', 'FREE'], ['expired', 'FREE'],
    ])('with a subscription that is now %s, sets the plan to %s', async (status, plan) => {
      stored('active');
      remoteStatus = status; // not what the message says, as when messages arrive late
      await send().expect(200);
      expect(planSetTo()).toEqual([[ORG, plan]]);
      expect(prisma.subscription.update.mock.calls[0][0]).toMatchObject({
        where: { organizationId: ORG }, data: { status, currentPeriodEnd: new Date(PERIOD_END * 1000) },
      });
    });

    it('leaves the plan alone while nothing has been paid', async () => {
      stored('created');
      await send().expect(200);
      expect(planSetTo()).toEqual([]);
    });

    it('is refused without a valid signature', async () => {
      stored('active');
      await send('sub_1', 'wrong').expect(401);
      await request(app.getHttpServer()).post('/billing/webhook').send({}).expect(401);
      expect(razorpay).not.toHaveBeenCalled();
    });

    it('ignores subscriptions that are not ours', async () => {
      stored(null);
      await send('sub_other').expect(200);
      expect(planSetTo()).toEqual([]);
    });

    it('answers with an error when Razorpay cannot be reached, so that it is sent again', async () => {
      stored('active');
      razorpay.mockRejectedValue(new Error('offline'));
      await send().expect(502);
    });
  });

  describe('cancelling', () => {
    const flags = () => prisma.subscription.update.mock.calls.map(([{ data }]) => data.cancelAtPeriodEnd).filter(flag => flag !== undefined);

    it('stops the payments at once, but keeps Pro until the end of the paid month', async () => {
      stored('active');
      remoteStatus = 'active';
      await call('post', '/billing/cancel').expect(201);
      const [[, init]] = sent('POST', '/subscriptions/sub_1/cancel');
      expect(JSON.parse(init.body)).toEqual({ cancel_at_cycle_end: false });
      expect(flags()).toEqual([true]);
      expect(prisma.subscription.update.mock.lastCall?.[0].data).toMatchObject({
        status: 'cancelled', currentPeriodEnd: new Date(PERIOD_END * 1000),
      });
      expect(planSetTo()).not.toContainEqual([ORG, 'FREE']);
    });

    it('ends Pro at once when the current month was not paid', async () => {
      stored('pending');
      remoteStatus = 'pending';
      await call('post', '/billing/cancel').expect(201);
      expect(flags()).not.toContain(true);
      expect(planSetTo().at(-1)).toEqual([ORG, 'FREE']);
    });

    it('is not recorded when Razorpay did not cancel', async () => {
      stored('active');
      remoteStatus = 'active';
      const answer = razorpay.getMockImplementation()!;
      razorpay.mockImplementation(async (url: string) => {
        if (url.endsWith('/cancel')) throw new Error('offline');
        return answer(url);
      });
      await call('post', '/billing/cancel').expect(502);
      expect(flags()).toEqual([true, false]);
    });

    it.each([[null, {}], ['cancelled', {}], ['active', { cancelAtPeriodEnd: true }]])(
      'is refused when there is nothing to cancel (%s %j)', async (status, changes) => {
        stored(status, changes);
        await call('post', '/billing/cancel').expect(409);
        expect(razorpay).not.toHaveBeenCalled();
      });
  });

  describe('after cancelling', () => {
    const cancelled = (endsInMs: number) => {
      stored('cancelled', { cancelAtPeriodEnd: true, currentPeriodEnd: new Date(Date.now() + endsInMs) });
      remoteStatus = 'cancelled';
      prisma.organization.findUnique.mockResolvedValue({ id: ORG, plan: 'PRO' });
      prisma.project.count.mockResolvedValue(3); // as many as Free allows
    };
    const addProject = () => call('post', '/projects', { name: 'Website', organizationId: ORG });
    const DAY = 86_400_000;

    it('Pro works during the paid month, and cannot be bought twice', async () => {
      cancelled(DAY);
      await addProject().expect(201);
      expect((await call('get', '/billing').expect(200)).body.plan).toBe('PRO');
      await call('post', '/billing/checkout').expect(409);
      expect(planSetTo()).toEqual([]);
    });

    it('a webhook does not end Pro early', async () => {
      cancelled(DAY);
      const body = JSON.stringify({ payload: { subscription: { entity: { id: 'sub_1' } } } });
      await request(app.getHttpServer()).post('/billing/webhook').set('Content-Type', 'application/json')
        .set('X-Razorpay-Signature', sign(body, 'webhook-secret')).send(body).expect(200);
      expect(planSetTo()).not.toContainEqual([ORG, 'FREE']);
    });

    it('Pro ends after the paid month, without a webhook', async () => {
      cancelled(-1000);
      await addProject().expect(403);
      expect(planSetTo()).toEqual([[ORG, 'FREE']]);
      expect((await call('get', '/billing').expect(200)).body.plan).toBe('FREE');
    });

    it('Pro can be bought again after the paid month', async () => {
      cancelled(-1000);
      expect((await call('post', '/billing/checkout').expect(201)).body.subscriptionId).toBe('sub_new');
      expect(planSetTo()).toEqual([[ORG, 'FREE']]); // or the unpaid new subscription would come with Pro
    });

    it('Pro that was given by hand later does not end', async () => {
      stored('cancelled', { currentPeriodEnd: new Date(Date.now() - 1000) });
      prisma.organization.findUnique.mockResolvedValue({ id: ORG, plan: 'PRO' });
      prisma.project.count.mockResolvedValue(3);
      await addProject().expect(201);
    });
  });

  it.each(['ADMIN', 'MEMBER', 'VIEWER'])('%s cannot pay or cancel', async role => {
    signInAs(role);
    stored('active');
    for (const path of ['checkout', 'confirm', 'cancel']) {
      await call('post', `/billing/${path}`, { paymentId: 'p', signature: 's' }).expect(403);
    }
  });

  it('checks with Razorpay when the paid month is over but no webhook came', async () => {
    stored('active', { currentPeriodEnd: new Date(Date.now() - 1000) });
    remoteStatus = 'cancelled';
    await call('get', '/billing').expect(200);
    expect(planSetTo()).toEqual([[ORG, 'FREE']]);
  });

  describe('deleting the organization', () => {
    it('stops the subscription first', async () => {
      stored('active');
      await call('delete', `/organizations/${ORG}`).expect(200);
      const [[, init]] = sent('POST', '/subscriptions/sub_1/cancel');
      expect(JSON.parse(init.body)).toEqual({ cancel_at_cycle_end: false });
      expect(prisma.organization.delete).toHaveBeenCalled();
    });

    it('does not happen if the subscription could not be stopped, which would keep charging', async () => {
      stored('active');
      razorpay.mockRejectedValue(new Error('offline'));
      await call('delete', `/organizations/${ORG}`).expect(502);
      expect(prisma.organization.delete).not.toHaveBeenCalled();
    });
  });
});
