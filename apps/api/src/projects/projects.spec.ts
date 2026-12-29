import { createTestApp, ORG, type TestApp } from '../../test/test-app.js';

const OTHER_ORG = '22222222-2222-4222-8222-222222222222';

describe('Projects', () => {
  let app: TestApp['app'];
  let prisma: TestApp['prisma'];
  let signInAs: TestApp['signInAs'];
  let call: TestApp['call'];

  beforeEach(async () => {
    ({ app, prisma, signInAs, call } = await createTestApp());
  });

  afterEach(() => app.close());

  it('lists the projects of the active organization', async () => {
    signInAs('VIEWER');
    prisma.project.findMany.mockResolvedValue([{ id: 'p', name: 'Website' }]);
    const res = await call('get', '/projects').expect(200);
    expect(res.body).toEqual([{ id: 'p', name: 'Website' }]);
    expect(prisma.project.findMany.mock.calls[0][0].where).toEqual({ organizationId: ORG });
  });

  it('lists the newest first', async () => {
    signInAs('VIEWER');
    await call('get', '/projects').expect(200);
    expect(prisma.project.findMany.mock.calls[0][0].orderBy).toEqual({ createdAt: 'desc' });
  });

  it('creates a project in the active organization, whatever the request says', async () => {
    signInAs('ADMIN');
    await call('post', '/projects', { name: 'Website', status: 'ACTIVE', organizationId: OTHER_ORG, createdBy: 'someone' }).expect(201);
    expect(prisma.project.create.mock.calls[0][0].data).toEqual({
      name: 'Website', status: 'ACTIVE', organizationId: ORG, createdBy: 'me',
    });
  });

  it.each([
    ['a missing name', { name: undefined }],
    ['an unknown status', { status: 'PAUSED' }],
    ['an invalid assignee', { assigneeId: 'not-an-id' }],
  ])('rejects %s', async (_, change) => {
    signInAs('ADMIN');
    await call('post', '/projects', { name: 'Website', organizationId: ORG, ...change }).expect(400);
    expect(prisma.project.create).not.toHaveBeenCalled();
  });

  it('updates and deletes a project', async () => {
    signInAs('OWNER');
    prisma.project.findFirst.mockResolvedValue({ id: 'p', assigneeId: null });
    await call('patch', '/projects/p', { status: 'COMPLETED' }).expect(200);
    expect(prisma.project.update.mock.calls[0][0]).toMatchObject({ where: { id: 'p' }, data: { status: 'COMPLETED' } });
    await call('delete', '/projects/p').expect(200);
    expect(prisma.project.delete).toHaveBeenCalledWith({ where: { id: 'p' } });
  });

  it('cannot find projects of other organizations', async () => {
    signInAs('OWNER');
    prisma.project.findFirst.mockResolvedValue(null);
    await call('get', '/projects/p').expect(404);
    await call('patch', '/projects/p', { name: 'x' }).expect(404);
    await call('delete', '/projects/p').expect(404);
    for (const [args] of prisma.project.findFirst.mock.calls) expect(args.where).toEqual({ id: 'p', organizationId: ORG });
    expect(prisma.project.update).not.toHaveBeenCalled();
    expect(prisma.project.delete).not.toHaveBeenCalled();
  });

  it.each(['MEMBER', 'VIEWER'])('%s can read but not change projects', async role => {
    signInAs(role);
    prisma.project.findFirst.mockResolvedValue({ id: 'p' });
    await call('get', '/projects/p').expect(200);
    await call('post', '/projects', { name: 'x', organizationId: ORG }).expect(403);
    await call('patch', '/projects/p', { name: 'x' }).expect(403);
    await call('delete', '/projects/p').expect(403);
  });
});
