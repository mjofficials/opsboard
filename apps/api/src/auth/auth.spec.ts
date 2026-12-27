import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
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
    id: 'u1', email: EMAIL, name: 'New', status: 'ACTIVE', password: await bcrypt.hash(PASSWORD, 4),
    memberships: [{ organizationId: ORG, role: 'OWNER', organization: { name: 'Org', logoPath: null } }],
  });

  describe('sign-up', () => {
    const signUp = { email: EMAIL, password: PASSWORD, name: 'New' };

    it('stores a hashed password and starts a session', async () => {
      prisma.user.create.mockResolvedValue({ ...(await account()), memberships: [] });
      const res = await post('/auth/register', signUp).expect(201);

      const { data } = prisma.user.create.mock.calls[0][0];
      expect(data).toMatchObject({ email: EMAIL, name: 'New' });
      expect(data.password).not.toBe(PASSWORD);
      expect(await bcrypt.compare(PASSWORD, data.password)).toBe(true);

      expect(res.headers['set-cookie'][0]).toMatch(/^access_token=.+; HttpOnly/);
      expect(res.body.user).toMatchObject({ id: 'u1', email: EMAIL, organizations: [] });
      expect(res.body.user).not.toHaveProperty('password');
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
});
