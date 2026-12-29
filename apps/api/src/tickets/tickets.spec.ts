import { createTestApp, type TestApp } from '../../test/test-app.js';

const PROJECT = '22222222-2222-4222-8222-222222222222';

describe('Tickets', () => {
  let app: TestApp['app'];
  let prisma: TestApp['prisma'];
  let call: TestApp['call'];

  beforeEach(async () => {
    let signInAs: TestApp['signInAs'];
    ({ app, prisma, signInAs, call } = await createTestApp());
    signInAs('MEMBER');
    prisma.project.findFirst.mockResolvedValue({ id: PROJECT });
    prisma.ticket.findFirst.mockResolvedValue({ id: 't', assigneeId: null });
  });

  afterEach(() => app.close());

  it('creates a ticket from what the web form sends, where the description may be empty', async () => {
    const ticket = { title: 'Fix login', description: '', status: 'REVIEW', priority: 'HIGH', projectId: PROJECT, assigneeId: null };
    await call('post', '/tickets', ticket).expect(201);
    expect(prisma.ticket.create.mock.calls[0][0].data).toEqual({ ...ticket, createdBy: 'me' });
  });

  it.each([
    ['a missing title', { title: undefined }],
    ['a title that is not text', { title: { set: 'x' } }],
    ['a missing description', { description: undefined }],
    ['an unknown status', { status: 'PAUSED' }],
    ['an unknown priority', { priority: 'EXTREME' }],
    ['an invalid project', { projectId: 'not-an-id' }],
    ['an invalid assignee', { assigneeId: 'not-an-id' }],
  ])('does not create a ticket with %s', async (_, change) => {
    await call('post', '/tickets', { title: 'T', description: 'D', projectId: PROJECT, ...change }).expect(400);
    expect(prisma.ticket.create).not.toHaveBeenCalled();
  });

  it.each([
    ['an empty title', { title: '' }],
    ['no title', { title: null }],
    ['an unknown status', { status: 'PAUSED' }],
  ])('does not update a ticket to have %s', async (_, change) => {
    await call('patch', '/tickets/t', change).expect(400);
    expect(prisma.ticket.update).not.toHaveBeenCalled();
  });

  it.each(['/tickets', `/tickets?projectId=${PROJECT}`])('lists the newest first for %s', async path => {
    await call('get', path).expect(200);
    expect(prisma.ticket.findMany.mock.calls[0][0].orderBy).toEqual({ createdAt: 'desc' });
  });

  it('can unassign a ticket', async () => {
    await call('patch', '/tickets/t', { assigneeId: null }).expect(200);
    expect(prisma.ticket.update.mock.calls[0][0].data).toEqual({ assigneeId: null });
  });
});
