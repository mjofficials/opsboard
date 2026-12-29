import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Set before AppModule is imported, and take priority over .env, so these tests
// never touch the real database, storage or email service.
Object.assign(process.env, {
  DATABASE_URL: 'postgresql://unused',
  JWT_SECRET: 'test-secret',
  SUPABASE_URL: 'http://localhost:1',
  SUPABASE_KEY: 'unused',
  RESEND_API_KEY: '',
  RAZORPAY_KEY_ID: 'rzp_test_key',
  RAZORPAY_KEY_SECRET: 'key-secret',
  RAZORPAY_PRO_PLAN_ID: 'plan_pro',
  RAZORPAY_WEBHOOK_SECRET: 'webhook-secret',
});

/** The organization that `signInAs` makes the user a member of. */
export const ORG = '11111111-1111-4111-8111-111111111111';

const model = () => ({
  findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn().mockResolvedValue([]), count: vi.fn().mockResolvedValue(0),
  deleteMany: vi.fn().mockResolvedValue({}), groupBy: vi.fn().mockResolvedValue([]), create: vi.fn().mockResolvedValue({}), update: vi.fn().mockResolvedValue({}), updateMany: vi.fn().mockResolvedValue({}), delete: vi.fn().mockResolvedValue({}),
});

const mockPrisma = () => ({
  $transaction: vi.fn(ops => Promise.all(ops)),
  user: model(), organization: model(), organizationMember: model(),
  project: model(), ticket: model(), ticketComment: model(), subscription: model(),
});

/** Starts the whole API on a mocked database. */
export async function createTestApp() {
  const prisma = mockPrisma();
  const { AppModule } = await import('../src/app.module.js');
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService).useValue(prisma)
    .compile();
  const app: INestApplication = moduleRef.createNestApplication({ rawBody: true });
  app.use(cookieParser());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
  await app.init();
  const cookie = `access_token=${new JwtService({ secret: 'test-secret' }).sign({ sub: 'me' })}`;

  /** Sets the role of the user behind `call`; null means no organization. */
  const signInAs = (role: string | null, status = 'ACTIVE') =>
    prisma.user.findUnique.mockResolvedValue({
      id: 'me', email: 'me@example.com', name: 'Me', status, sessionVersion: 0, emailVerifiedAt: new Date(),
      memberships: role ? [{ organizationId: ORG, role, organization: { name: 'Org', logoPath: null } }] : [],
    });

  /** Sends a request with a valid session cookie. */
  const call = (method: 'get' | 'post' | 'patch' | 'delete', path: string, body?: object) =>
    request(app.getHttpServer())[method](path).set('Cookie', cookie).send(body);

  return { app, prisma, signInAs, call };
}

export type TestApp = Awaited<ReturnType<typeof createTestApp>>;
