import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { EmailService } from '../email/email.service.js';
import { createTestApp, ORG, type TestApp } from '../../test/test-app.js';

const EMAIL = 'new@example.com';
const PASSWORD = 'secret123';

describe('Authentication', () => {
  let app: TestApp['app'];
  let prisma: TestApp['prisma'];

  beforeEach(async () => {
    ({ app, prisma } = await createTestApp());
  });

  afterEach(() => app.close());

  const post = (path: string, body?: object) => request(app.getHttpServer()).post(path).send(body);
  const account = async () => ({
    id: 'u1', email: EMAIL, name: 'New', status: 'ACTIVE', sessionVersion: 0, emailVerifiedAt: new Date() as Date | null, password: await bcrypt.hash(PASSWORD, 4),
    memberships: [{ organizationId: ORG, role: 'OWNER', organization: { name: 'Org', logoPath: null } }],
  });

  describe('sign-up', () => {
    const signUp = { email: EMAIL, password: PASSWORD, name: 'New' };

    beforeEach(async () => {
      prisma.user.create.mockResolvedValue({ ...(await account()), memberships: [] });
      prisma.user.updateMany.mockResolvedValue({ count: 1 });
    });

    it('stores a hashed password, and sends a link instead of starting a session', async () => {
      const sendLink = vi.spyOn(app.get(EmailService), 'sendLink').mockResolvedValue();
      const res = await post('/auth/register', signUp).expect(201);

      const { data } = prisma.user.create.mock.calls[0][0];
      expect(data).toMatchObject({ email: EMAIL, name: 'New', emailVerifiedAt: null });
      expect(data.password).not.toBe(PASSWORD);
      expect(await bcrypt.compare(PASSWORD, data.password)).toBe(true);

      expect(res.headers['set-cookie']).toBeUndefined();
      expect(res.body).toEqual({ message: expect.any(String), emailVerificationRequired: true });

      const token = new URL(sendLink.mock.calls[0][3].url).searchParams.get('token')!;
      const stored = prisma.user.updateMany.mock.calls[0][0].data.emailVerificationHash;
      expect(stored).not.toBe(token);
      prisma.user.findFirst.mockResolvedValue({ id: 'u1', pendingEmail: null, memberships: [] });
      await post('/auth/verify-email', { token }).expect(200);
      expect(prisma.user.findFirst.mock.calls[0][0].where).toEqual({
        emailVerificationHash: stored, emailVerificationExpiresAt: { gt: expect.any(Date) },
      });
      const { where, data: confirmed } = prisma.user.update.mock.calls[0][0];
      expect(where).toEqual({ id: 'u1', emailVerificationHash: stored });
      expect(confirmed).toMatchObject({ emailVerifiedAt: expect.any(Date), emailVerificationHash: null });
      expect(confirmed).not.toHaveProperty('email');
    });

    it('switches to a new address once it is confirmed, on memberships too', async () => {
      prisma.user.findFirst.mockResolvedValue({ id: 'u1', pendingEmail: 'next@example.com', memberships: [{ organizationId: ORG }] });
      await post('/auth/verify-email', { token: 't' }).expect(200);
      expect(prisma.user.update.mock.calls[0][0].data).toMatchObject({ email: 'next@example.com', pendingEmail: null, passwordResetHash: null });
      expect(prisma.organizationMember.updateMany).toHaveBeenCalledWith({ where: { userId: 'u1' }, data: { email: 'next@example.com' } });
    });

    it('starts a session right away for someone using an invite sent to that address', async () => {
      const invite = (email: string, status: string) => prisma.organizationMember.findUnique.mockResolvedValue({ email, status });
      const body = { ...signUp, inviteToken: 'tok' };
      invite('New@example.com', 'PENDING');
      const res = await post('/auth/register', body).expect(201);
      expect(res.headers['set-cookie'][0]).toMatch(/^access_token=.+; HttpOnly/);
      expect(res.body.user).toMatchObject({ id: 'u1', email: EMAIL });
      expect(res.body.user).not.toHaveProperty('password');
      expect(prisma.user.create.mock.lastCall?.[0].data.emailVerifiedAt).toBeInstanceOf(Date);

      for (const [email, status] of [['other@example.com', 'PENDING'], [EMAIL, 'ACCEPTED']]) {
        invite(email, status);
        const refused = await post('/auth/register', body).expect(201);
        expect(refused.headers['set-cookie']).toBeUndefined();
      }
    });

    it('rejects a used or expired link', async () => {
      prisma.user.findFirst.mockResolvedValue(null);
      await post('/auth/verify-email', { token: 'used' }).expect(400);
    });

    it('rejects an email that is already registered', async () => {
      prisma.user.findUnique.mockResolvedValue(await account());
      await post('/auth/register', signUp).expect(409);
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it.each([
      ['an invalid email', { email: 'nope' }],
      ['a short password', { password: '12345' }],
      ['a missing name', { name: undefined }],
    ])('rejects %s', async (_, change) => {
      await post('/auth/register', { ...signUp, ...change }).expect(400);
      expect(prisma.user.create).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    const login = { email: EMAIL, password: PASSWORD };

    it('starts a session that later requests can use', async () => {
      prisma.user.findUnique.mockResolvedValue(await account());
      const res = await post('/auth/login', login).expect(200);
      expect(res.body.user).toMatchObject({ id: 'u1', organizationId: ORG });
      expect(res.body.user).not.toHaveProperty('password');

      const cookie = res.headers['set-cookie'][0].split(';')[0];
      const me = await request(app.getHttpServer()).get('/auth/me').set('Cookie', cookie).expect(200);
      expect(me.body.user).toMatchObject({ id: 'u1', role: 'OWNER', organizationId: ORG });
      expect(me.body.user).not.toHaveProperty('password');
      expect(prisma.user.findUnique.mock.lastCall?.[0].where).toEqual({ id: 'u1' });
    });

    it('rejects a wrong password and an unknown email', async () => {
      prisma.user.findUnique.mockResolvedValue(await account());
      const wrong = await post('/auth/login', { ...login, password: 'wrong-password' }).expect(401);
      expect(wrong.headers['set-cookie']).toBeUndefined();
      prisma.user.findUnique.mockResolvedValue(null);
      await post('/auth/login', login).expect(401);
    });

    it('needs a confirmed email, but says so only when the password is right', async () => {
      prisma.user.findUnique.mockResolvedValue({ ...(await account()), emailVerifiedAt: null });
      const res = await post('/auth/login', login).expect(403);
      expect(res.body.code).toBe('EMAIL_NOT_VERIFIED');
      expect(res.headers['set-cookie']).toBeUndefined();
      await post('/auth/login', { ...login, password: 'wrong-password' }).expect(401);
    });

    it('allows the cookie across sites in production, over HTTPS only', async () => {
      // The web app and the API are on different domains there
      vi.spyOn(app.get(ConfigService), 'get').mockImplementation((key: string) => (key === 'NODE_ENV' ? 'production' : undefined));
      prisma.user.findUnique.mockResolvedValue(await account());
      const res = await post('/auth/login', login).expect(200);
      expect(res.headers['set-cookie'][0]).toMatch(/HttpOnly; Secure; SameSite=None/);
    });
  });

  describe('sessions', () => {
    it.each([undefined, 'access_token=forged'])('rejects the cookie %s', async cookie => {
      const req = request(app.getHttpServer()).get('/auth/me');
      await (cookie ? req.set('Cookie', cookie) : req).expect(401);
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('end on logout', async () => {
      const res = await post('/auth/logout').expect(200);
      expect(res.headers['set-cookie'][0]).toMatch(/^access_token=;.*Expires=Thu, 01 Jan 1970/);
    });
  });

  describe('password reset', () => {
    const requestLink = () => post('/auth/forgot-password', { email: EMAIL }).expect(200);

    it('emails a link holding a token that is stored only as a hash', async () => {
      const sendLink = vi.spyOn(app.get(EmailService), 'sendLink').mockResolvedValue();
      prisma.user.updateMany.mockResolvedValue({ count: 1 });
      await requestLink();

      const [to, , , link] = sendLink.mock.calls[0];
      expect(to).toBe(EMAIL);
      const token = new URL(link.url).searchParams.get('token')!;
      const { where, data } = prisma.user.updateMany.mock.calls[0][0];
      expect(where).toMatchObject({ email: EMAIL, status: 'ACTIVE' });
      expect(data.passwordResetHash).toMatch(/^[0-9a-f]{64}$/);
      expect(data.passwordResetHash).not.toBe(token);

      await post('/auth/reset-password', { token, password: 'new-password' }).expect(200);
      const reset = prisma.user.updateMany.mock.lastCall?.[0];
      expect(reset.where).toEqual({
        passwordResetHash: data.passwordResetHash, passwordResetExpiresAt: { gt: expect.any(Date) }, status: 'ACTIVE',
      });
      expect(reset.data).toMatchObject({ passwordResetHash: null, passwordResetExpiresAt: null, sessionVersion: { increment: 1 } });
      expect(await bcrypt.compare('new-password', reset.data.password)).toBe(true);
    });

    it('gives the same answer for an unknown email, and sends nothing', async () => {
      const sendLink = vi.spyOn(app.get(EmailService), 'sendLink').mockResolvedValue();
      prisma.user.updateMany.mockResolvedValue({ count: 1 });
      const known = await requestLink();
      prisma.user.updateMany.mockResolvedValue({ count: 0 });
      const unknown = await requestLink();
      expect(unknown.body).toEqual(known.body);
      expect(sendLink).toHaveBeenCalledTimes(1);
    });

    it('rejects a bad link and a short password', async () => {
      prisma.user.updateMany.mockResolvedValue({ count: 0 });
      await post('/auth/reset-password', { token: 'used', password: 'new-password' }).expect(400);
      prisma.user.updateMany.mockClear();
      await post('/auth/reset-password', { token: 'ok', password: '12345' }).expect(400);
      await post('/auth/reset-password', { token: { not: null }, password: 'new-password' }).expect(400);
      expect(prisma.user.updateMany).not.toHaveBeenCalled();
    });

    it('ends sessions from before the reset', async () => {
      prisma.user.findUnique.mockResolvedValue(await account());
      const res = await post('/auth/login', { email: EMAIL, password: PASSWORD }).expect(200);
      const cookie = res.headers['set-cookie'][0].split(';')[0];
      const me = () => request(app.getHttpServer()).get('/auth/me').set('Cookie', cookie);
      await me().expect(200);
      prisma.user.findUnique.mockResolvedValue({ ...(await account()), sessionVersion: 1 });
      await me().expect(401);
    });
  });

  describe('attempt limits', () => {
    afterEach(() => vi.unstubAllEnvs());

    it.each([
      ['/auth/login', { email: EMAIL, password: PASSWORD }, 10, 401],
      ['/auth/forgot-password', { email: EMAIL }, 5, 200],
      ['/auth/resend-verification', { email: EMAIL }, 5, 200],
      ['/auth/verify-email', { token: 't' }, 10, 400],
      ['/auth/reset-password', { token: 't', password: PASSWORD }, 10, 400],
    ])('stop repeated calls to %s', async (path, body, limit, status) => {
      prisma.user.updateMany.mockResolvedValue({ count: 0 });
      for (let i = 0; i < limit; i++) await post(path, body).expect(status);
      const res = await post(path, body).expect(429);
      expect(res.body.message).toMatch(/Too many attempts/);
    });

    it('count each visitor separately on Render, and ignore the header elsewhere', async () => {
      prisma.user.updateMany.mockResolvedValue({ count: 0 });
      const from = (ip: string) => post('/auth/forgot-password', { email: EMAIL }).set('CF-Connecting-IP', ip);
      vi.stubEnv('RENDER', 'true');
      for (let i = 0; i < 5; i++) await from('1.1.1.1').expect(200);
      await from('1.1.1.1').expect(429);
      await from('2.2.2.2').expect(200);
      vi.stubEnv('RENDER', '');
      for (let i = 0; i < 5; i++) await from(`3.3.3.${i}`).expect(200);
      await from('3.3.3.9').expect(429);
    });
  });
});
