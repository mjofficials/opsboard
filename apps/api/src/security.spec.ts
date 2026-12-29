import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { createTestApp, ORG, type TestApp } from '../test/test-app.js';

const OTHER_ORG = '22222222-2222-4222-8222-222222222222';
const TICKET = '33333333-3333-4333-8333-333333333333';

describe('API access control', () => {
  let app: TestApp['app'];
  let prisma: TestApp['prisma'];
  let signInAs: TestApp['signInAs'];
  let call: TestApp['call'];

  beforeEach(async () => {
    ({ app, prisma, signInAs, call } = await createTestApp());
  });

  afterEach(() => app.close());

  describe('users without an organization', () => {
    beforeEach(() => signInAs(null));

    it('get an empty user list', async () => {
      const res = await call('get', '/users').expect(200);
      expect(res.body).toEqual([]);
      expect(prisma.user.findMany).not.toHaveBeenCalled();
    });

    it.each(['/projects', '/projects/x', '/tickets', '/tickets/x', '/tickets/x/comments', '/ticket-comments/x', '/dashboard'])(
      'cannot read %s', async path => { await call('get', path).expect(403); });
  });

  describe('users', () => {
    const target = (role = 'MEMBER') =>
      prisma.organizationMember.findFirst.mockResolvedValue({ id: 'm1', role, user: { id: 'u1', status: 'ACTIVE' } });

    it.each(['MEMBER', 'VIEWER'])('%s cannot edit or remove users', async role => {
      signInAs(role);
      await call('patch', '/users/u1', { name: 'x' }).expect(403);
      await call('delete', '/users/u1').expect(403);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('hides users of other organizations', async () => {
      signInAs('OWNER');
      prisma.organizationMember.findFirst.mockResolvedValue(null);
      await call('get', '/users/u1').expect(404);
      await call('patch', '/users/u1', { name: 'x' }).expect(404);
      await call('delete', '/users/u1').expect(404);
      expect(prisma.organizationMember.findFirst.mock.calls[0][0].where).toEqual({ userId: 'u1', organizationId: ORG });
    });

    it('never writes a password', async () => {
      signInAs('ADMIN'); target();
      await call('patch', '/users/u1', { name: 'New', password: 'hunter22' }).expect(200);
      expect(prisma.user.update.mock.calls[0][0].data).toEqual({ name: 'New' });
    });

    it('protects owners, and accounts shared with other organizations', async () => {
      signInAs('ADMIN'); target('OWNER');
      await call('patch', '/users/u1', { name: 'x' }).expect(403);
      await call('delete', '/users/u1').expect(403);
      target(); prisma.organizationMember.count.mockResolvedValue(1);
      await call('patch', '/users/u1', { name: 'x' }).expect(403);
    });

    it('keeps the current email until the new one is confirmed, and only for your own account', async () => {
      signInAs('ADMIN'); target();
      await call('patch', '/users/u1', { email: 'new@example.com' }).expect(403);
      expect(prisma.user.updateMany).not.toHaveBeenCalled();

      const me = {
        id: 'me', email: 'me@example.com', name: 'Me', status: 'ACTIVE', sessionVersion: 0, emailVerifiedAt: new Date(),
        memberships: [{ organizationId: ORG, role: 'ADMIN', organization: { name: 'Org', logoPath: null } }],
      };
      prisma.user.findUnique.mockImplementation(async ({ where }) => (where.email ? null : me));
      prisma.user.updateMany.mockResolvedValue({ count: 1 });
      const res = await call('patch', '/users/me', { email: 'new@example.com' }).expect(200);
      expect(res.body.pendingEmail).toBe('new@example.com');
      expect(prisma.user.updateMany.mock.calls[0][0]).toMatchObject({ where: { id: 'me' }, data: { pendingEmail: 'new@example.com' } });
      expect(prisma.user.update.mock.calls[0][0].data).toEqual({});
    });

    it('changes the role on the membership', async () => {
      signInAs('ADMIN'); target();
      prisma.organizationMember.count.mockResolvedValue(1); // role is allowed even for shared accounts
      const res = await call('patch', '/users/u1', { role: 'VIEWER', status: 'ACTIVE' }).expect(200);
      expect(res.body.role).toBe('VIEWER');
      expect(prisma.organizationMember.update).toHaveBeenCalledWith({ where: { id: 'm1' }, data: { role: 'VIEWER' } });
      expect(prisma.user.update.mock.calls[0][0].data).toEqual({});
    });

    it('only lets owners promote to owner, and nobody change their own role', async () => {
      signInAs('ADMIN'); target();
      await call('patch', '/users/u1', { role: 'OWNER' }).expect(403);
      await call('patch', '/users/me', { role: 'VIEWER' }).expect(403);
      expect(prisma.organizationMember.update).not.toHaveBeenCalled();
      signInAs('OWNER');
      await call('patch', '/users/u1', { role: 'OWNER' }).expect(200);
    });

    it('removes the membership, not the account', async () => {
      signInAs('ADMIN'); target();
      await call('delete', '/users/u1').expect(200);
      expect(prisma.organizationMember.delete).toHaveBeenCalledWith({ where: { id: 'm1' } });
      expect(prisma.user.delete).not.toHaveBeenCalled();
      const data = { assigneeId: null };
      expect(prisma.ticket.updateMany).toHaveBeenCalledWith({ where: { assigneeId: 'u1', project: { organizationId: ORG } }, data });
      expect(prisma.project.updateMany).toHaveBeenCalledWith({ where: { assigneeId: 'u1', organizationId: ORG }, data });
    });
  });

  describe('organizations', () => {
    it('hides organizations the caller does not belong to', async () => {
      signInAs('OWNER');
      await call('get', `/organizations/${OTHER_ORG}`).expect(404);
      await call('patch', `/organizations/${OTHER_ORG}`, { name: 'x' }).expect(404);
      await call('delete', `/organizations/${OTHER_ORG}`).expect(404);
      await call('post', `/organizations/${OTHER_ORG}/avatar`).expect(404);
      expect(prisma.organization.delete).not.toHaveBeenCalled();
    });

    it('lets members read but only admins and owners change', async () => {
      prisma.organization.findUnique.mockResolvedValue({ id: ORG });
      signInAs('MEMBER');
      await call('get', `/organizations/${ORG}`).expect(200);
      await call('patch', `/organizations/${ORG}`, { name: 'x' }).expect(403);
      await call('delete', `/organizations/${ORG}`).expect(403);
      signInAs('ADMIN');
      await call('patch', `/organizations/${ORG}`, { name: 'x' }).expect(200);
    });

    it('cannot choose their own plan', async () => {
      prisma.organization.findUnique.mockResolvedValue({ id: ORG });
      prisma.organization.create.mockResolvedValue({ id: ORG });
      signInAs('OWNER');
      await call('post', '/organizations', { name: 'x', plan: 'ENTERPRISE' }).expect(201);
      await call('patch', `/organizations/${ORG}`, { name: 'x', plan: 'ENTERPRISE' }).expect(200);
      expect(prisma.organization.create.mock.calls[0][0].data).toEqual({ name: 'x' });
      expect(prisma.organization.update.mock.calls[0][0].data).toEqual({ name: 'x' });
    });

    it('refuses a logo that is missing or larger than 2 MB', async () => {
      prisma.organization.findUnique.mockResolvedValue({ id: ORG });
      signInAs('OWNER');
      await call('post', `/organizations/${ORG}/avatar`).expect(400);
      await call('post', `/organizations/${ORG}/avatar`)
        .attach('file', Buffer.alloc(2 * 1024 * 1024 + 1), { filename: 'logo.png', contentType: 'image/png' })
        .expect(413);
    });

    it('can only be deleted by an owner', async () => {
      prisma.organization.findUnique.mockResolvedValue({ id: ORG });
      signInAs('ADMIN');
      await call('delete', `/organizations/${ORG}`).expect(403);
      expect(prisma.organization.delete).not.toHaveBeenCalled();
      signInAs('OWNER');
      await call('delete', `/organizations/${ORG}`).expect(200);
    });
  });

  describe('tickets', () => {
    it('never loads full user records', async () => {
      signInAs('MEMBER'); prisma.ticket.findFirst.mockResolvedValue({ id: TICKET });
      await call('get', '/tickets').expect(200);
      await call('get', '/tickets?projectId=p').expect(200);
      await call('get', `/tickets/${TICKET}/comments`).expect(200);
      const select = { id: true, name: true, email: true };
      for (const [args] of [...prisma.ticket.findMany.mock.calls, ...prisma.ticket.findFirst.mock.calls]) {
        expect(args.include).toMatchObject({ assignee: { select }, creator: { select } });
      }
      expect(prisma.ticketComment.findMany.mock.calls[0][0].include).toEqual({ user: { select } });
    });

    it('drops unknown fields and rejects projects and assignees from elsewhere', async () => {
      signInAs('MEMBER'); prisma.ticket.findFirst.mockResolvedValue({ id: TICKET });
      await call('patch', `/tickets/${TICKET}`, { title: 'T', creator: { update: { password: 'x' } } }).expect(200);
      expect(prisma.ticket.update.mock.calls[0][0].data).toEqual({ title: 'T' });
      await call('patch', `/tickets/${TICKET}`, { projectId: OTHER_ORG }).expect(404);
      await call('patch', `/tickets/${TICKET}`, { assigneeId: OTHER_ORG }).expect(404);
      expect(prisma.ticket.update).toHaveBeenCalledTimes(1);
    });
  });

  it('keeps a project in its organization on update', async () => {
    signInAs('ADMIN'); prisma.project.findFirst.mockResolvedValue({ id: 'p' });
    await call('patch', '/projects/p', { name: 'n', organizationId: OTHER_ORG }).expect(200);
    expect(prisma.project.update.mock.calls[0][0].data.organizationId).toBe(ORG);
  });

  it('only assigns projects within the organization', async () => {
    signInAs('ADMIN'); prisma.project.findFirst.mockResolvedValue({ id: 'p', assigneeId: null });
    const body = { name: 'n', organizationId: ORG, assigneeId: TICKET };
    await call('post', '/projects', body).expect(404);
    await call('patch', '/projects/p', { assigneeId: TICKET }).expect(404);
    prisma.organizationMember.findFirst.mockResolvedValue({ id: 'm1' });
    await call('post', '/projects', body).expect(201);
    await call('patch', '/projects/p', { assigneeId: TICKET }).expect(200);
    await call('patch', '/projects/p', { assigneeId: null }).expect(200);
    expect(prisma.project.update.mock.lastCall?.[0].data.assigneeId).toBeNull();
  });

  it('does not touch assignments when an unanswered invite is deleted', async () => {
    signInAs('ADMIN');
    prisma.organizationMember.findFirst.mockResolvedValue({ id: 'i', role: 'MEMBER', userId: null, organizationId: ORG });
    await call('delete', '/teams/i').expect(200);
    expect(prisma.organizationMember.delete).toHaveBeenCalled();
    expect(prisma.ticket.updateMany).not.toHaveBeenCalled();
  });

  it('summarizes only the active organization on the dashboard', async () => {
    signInAs('VIEWER');
    const group = (status: string, priority: string, count: number) => ({ status, priority, _count: { _all: count } });
    prisma.ticket.groupBy.mockResolvedValue([group('OPEN', 'URGENT', 2), group('REVIEW', 'LOW', 1), group('CLOSED', 'URGENT', 4)]);
    const res = await call('get', '/dashboard').expect(200);
    expect(res.body).toMatchObject({ openTickets: 3, urgentTickets: 2 });
    expect(res.body.ticketsByStatus.map((row: { count: number }) => row.count)).toEqual([2, 0, 1, 0, 4]);
    expect(res.body.openTicketsByPriority.map((row: { count: number }) => row.count)).toEqual([1, 0, 0, 2]);
    for (const [args] of prisma.project.count.mock.calls) expect(args.where.organizationId).toBe(ORG);
    const { groupBy, count, findMany } = prisma.ticket;
    for (const [args] of [...groupBy.mock.calls, ...count.mock.calls, ...findMany.mock.calls]) {
      expect(args.where.project).toEqual({ organizationId: ORG });
    }
    for (const [args] of findMany.mock.calls) {
      expect(args.select.assignee).toEqual({ select: { id: true, name: true, email: true } });
    }
  });

  describe('comments', () => {
    it('viewers cannot post', async () => {
      signInAs('VIEWER');
      await call('post', '/ticket-comments', { ticketId: TICKET, comment: 'hi' }).expect(403);
    });

    it('cannot be posted to tickets in other organizations', async () => {
      signInAs('MEMBER'); prisma.ticket.findFirst.mockResolvedValue(null);
      await call('post', '/ticket-comments', { ticketId: TICKET, comment: 'hi' }).expect(404);
      expect(prisma.ticketComment.create).not.toHaveBeenCalled();
    });

    it('can be edited by the author only, and deleted by the author or an admin', async () => {
      prisma.ticketComment.findFirst.mockResolvedValue({ id: 'c', userId: 'someone-else' });
      signInAs('MEMBER');
      await call('patch', '/ticket-comments/c', { comment: 'x' }).expect(403);
      await call('delete', '/ticket-comments/c').expect(403);
      signInAs('ADMIN');
      await call('patch', '/ticket-comments/c', { comment: 'x' }).expect(403);
      await call('delete', '/ticket-comments/c').expect(200);
      prisma.ticketComment.findFirst.mockResolvedValue({ id: 'c', userId: 'me' });
      signInAs('MEMBER');
      await call('patch', '/ticket-comments/c', { comment: 'x' }).expect(200);
    });
  });

  describe('team invites', () => {
    it('only owners can invite owners', async () => {
      signInAs('ADMIN');
      await call('post', '/teams', { email: 'a@example.com', role: 'OWNER' }).expect(403);
      await call('post', '/teams', { email: 'a@example.com', role: 'NONSENSE' }).expect(400);
      expect(prisma.organizationMember.create).not.toHaveBeenCalled();
      await call('post', '/teams', { email: 'a@example.com', role: 'MEMBER' }).expect(201);
    });

    it('can only be answered by the invited person, once', async () => {
      signInAs(null);
      const invite = (email: string, status: string) =>
        prisma.organizationMember.findUnique.mockResolvedValue({ id: 'i', email, status });
      invite('other@example.com', 'PENDING');
      await call('post', '/teams/i/accept').expect(404);
      await call('post', '/teams/i/reject').expect(404);
      invite('me@example.com', 'ACCEPTED');
      await call('post', '/teams/i/accept').expect(409);
      invite('me@example.com', 'PENDING');
      await call('post', '/teams/i/accept').expect(201);
    });

    it('cannot be answered from an unconfirmed address', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'me', email: 'me@example.com', name: 'Me', status: 'ACTIVE', sessionVersion: 0, emailVerifiedAt: null, memberships: [],
      });
      prisma.organizationMember.findUnique.mockResolvedValue({ id: 'i', email: 'me@example.com', status: 'PENDING' });
      await call('post', '/teams/i/accept').expect(403);
      expect(prisma.organizationMember.update).not.toHaveBeenCalled();
    });

    it('shows an invite to anyone holding its token, but only while pending', async () => {
      const get = () => request(app.getHttpServer()).get('/invites/tok');
      const invite = { email: 'Me@example.com', role: 'MEMBER', status: 'PENDING', organization: { name: 'Org' } };
      prisma.organizationMember.findUnique.mockResolvedValue(invite);
      prisma.user.findFirst.mockResolvedValue({ email: 'me@example.com' });
      const res = await get().expect(200);
      expect(res.body).toEqual({ email: 'me@example.com', role: 'MEMBER', organizationName: 'Org', hasAccount: true });
      prisma.organizationMember.findUnique.mockResolvedValue({ ...invite, email: 'a_b@example.com' });
      await get().expect(200);
      expect(prisma.user.findFirst.mock.lastCall?.[0].where.email.equals).toBe('a\\_b@example.com');
      prisma.organizationMember.findUnique.mockResolvedValue({ ...invite, status: 'ACCEPTED' });
      await get().expect(404);
      prisma.organizationMember.findUnique.mockResolvedValue(null);
      await get().expect(404);
    });

    it('can be sent again after a rejection, but not while pending or accepted', async () => {
      signInAs('ADMIN');
      const send = () => call('post', '/teams', { email: 'a@example.com', role: 'MEMBER' });
      for (const status of ['PENDING', 'ACCEPTED']) {
        prisma.organizationMember.findFirst.mockResolvedValue({ id: 'i', status });
        await send().expect(409);
      }
      prisma.organizationMember.findFirst.mockResolvedValue({ id: 'i', status: 'REJECTED' });
      await send().expect(201);
      expect(prisma.organizationMember.create).not.toHaveBeenCalled();
      expect(prisma.organizationMember.update.mock.calls[0][0]).toMatchObject({
        where: { id: 'i' }, data: { status: 'PENDING', userId: null, inviteToken: expect.any(String) },
      });
    });

    it('cannot remove members of other organizations', async () => {
      signInAs('OWNER'); prisma.organizationMember.findFirst.mockResolvedValue(null);
      await call('delete', '/teams/i').expect(404);
      expect(prisma.organizationMember.delete).not.toHaveBeenCalled();
    });
  });

  describe('active organization', () => {
    beforeEach(() => prisma.user.findUnique.mockResolvedValue({
      id: 'me', email: 'me@example.com', name: 'Me', status: 'ACTIVE', sessionVersion: 0, emailVerifiedAt: new Date(),
      memberships: [
        { organizationId: ORG, role: 'OWNER', organization: { name: 'A', logoPath: null } },
        { organizationId: OTHER_ORG, role: 'VIEWER', organization: { name: 'B', logoPath: null } },
      ],
    }));

    it('uses the data and role of the selected organization', async () => {
      await call('get', '/projects').set('x-tenant-id', OTHER_ORG).expect(200);
      expect(prisma.project.findMany.mock.calls[0][0].where).toEqual({ organizationId: OTHER_ORG });
      await call('post', '/projects', { name: 'n', organizationId: OTHER_ORG }).set('x-tenant-id', OTHER_ORG).expect(403);
      await call('post', '/projects', { name: 'n', organizationId: ORG }).set('x-tenant-id', ORG).expect(201);
    });

    it('defaults to the first organization', async () => {
      await call('get', '/projects').expect(200);
      expect(prisma.project.findMany.mock.calls[0][0].where).toEqual({ organizationId: ORG });
    });

    it('rejects an organization the user does not belong to', async () => {
      await call('get', '/projects').set('x-tenant-id', TICKET).expect(403);
      await call('get', '/users').set('x-tenant-id', TICKET).expect(403);
      expect(prisma.project.findMany).not.toHaveBeenCalled();
    });
  });

  describe('inactive accounts', () => {
    it.each(['SUSPENDED', 'INACTIVE'])('%s users cannot log in or use a session', async status => {
      signInAs('OWNER', status);
      await call('get', '/auth/me').expect(401);
      const password = await bcrypt.hash('secret123', 4);
      const login = { email: 'me@example.com', password: 'secret123' };
      const account = { id: 'me', email: 'me@example.com', name: 'Me', password, emailVerifiedAt: new Date(), memberships: [] };
      prisma.user.findUnique.mockResolvedValue({ ...account, status });
      await call('post', '/auth/login', login).expect(401);
      prisma.user.findUnique.mockResolvedValue({ ...account, status: 'ACTIVE' });
      await call('post', '/auth/login', login).expect(200);
    });
  });
});
