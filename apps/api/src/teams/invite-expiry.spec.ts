import request from 'supertest';
import { createTestApp, ORG, type TestApp } from '../../test/test-app.js';

const DAY = 24 * 60 * 60 * 1000;
const fromNow = (ms: number) => new Date(Date.now() + ms);

describe('Expiry of team invites', () => {
  let app: TestApp['app'];
  let prisma: TestApp['prisma'];
  let signInAs: TestApp['signInAs'];
  let call: TestApp['call'];

  const invite = (changes: object) => ({
    id: 'i', email: 'me@example.com', role: 'MEMBER', status: 'PENDING', organizationId: ORG,
    organization: { name: 'Org' }, inviteExpiresAt: fromNow(DAY), ...changes,
  });
  const send = () => call('post', '/teams', { email: 'a@example.com', role: 'MEMBER' });
  const expectAWeekFromNow = (date: Date) => expect(Math.abs(date.getTime() - Date.now() - 7 * DAY)).toBeLessThan(DAY / 24);

  beforeEach(async () => {
    ({ app, prisma, signInAs, call } = await createTestApp());
    signInAs('ADMIN');
  });

  afterEach(() => app.close());

  it('is a week after sending', async () => {
    await send().expect(201);
    expectAWeekFromNow(prisma.organizationMember.create.mock.calls[0][0].data.inviteExpiresAt);
  });

  it.each([
    ['past its date', { inviteExpiresAt: fromNow(-1000) }],
    ['marked as expired', { status: 'EXPIRED', inviteExpiresAt: fromNow(-DAY) }],
  ])('an invite %s cannot be opened or answered', async (_, changes) => {
    prisma.organizationMember.findUnique.mockResolvedValue(invite(changes));
    const answers = [
      await request(app.getHttpServer()).get('/invites/tok'),
      await call('post', '/teams/accept-invite', { token: 'tok' }),
      await call('post', '/teams/i/accept'),
      await call('post', '/teams/i/reject'),
    ];
    for (const { status, body } of answers) {
      expect(status).toBe(410);
      expect(body.message).toBe('This invitation has expired. Ask the organization to send you a new one.');
    }
    expect(prisma.organizationMember.update).not.toHaveBeenCalled();
  });

  it('an invite can be accepted before its date', async () => {
    prisma.organizationMember.findUnique.mockResolvedValue(invite({}));
    await call('post', '/teams/accept-invite', { token: 'tok' }).expect(201);
  });

  it('an expired invite does not confirm the email address of a new account', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({ id: 'u', email: 'me@example.com', memberships: [], sessionVersion: 0 });
    prisma.organizationMember.findUnique.mockResolvedValue(invite({ inviteExpiresAt: fromNow(-1000) }));
    await request(app.getHttpServer()).post('/auth/register')
      .send({ name: 'Me', email: 'me@example.com', password: 'secret1', inviteToken: 'tok' });
    expect(prisma.user.create.mock.calls[0][0].data.emailVerifiedAt).toBeNull();
  });

  it('can be sent again once expired, with a new link and date', async () => {
    prisma.organizationMember.findFirst.mockResolvedValue(invite({ inviteExpiresAt: fromNow(-1000) }));
    await send().expect(201);
    const { where, data } = prisma.organizationMember.update.mock.calls[0][0];
    expect(where).toEqual({ id: 'i' });
    expect(data).toMatchObject({ status: 'PENDING', inviteToken: expect.any(String) });
    expectAWeekFromNow(data.inviteExpiresAt);
  });

  it('marks overdue invites of the organization as expired before listing them', async () => {
    await call('get', '/teams?status=EXPIRED').expect(200);
    const { where, data } = prisma.organizationMember.updateMany.mock.calls[0][0];
    expect(where).toEqual({ organizationId: ORG, status: 'PENDING', inviteExpiresAt: { lte: expect.any(Date) } });
    expect(data).toEqual({ status: 'EXPIRED' });
    expect(prisma.organizationMember.updateMany.mock.invocationCallOrder[0])
      .toBeLessThan(prisma.organizationMember.findMany.mock.invocationCallOrder[0]);
  });
});
