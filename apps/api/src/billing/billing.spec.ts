import { createTestApp, ORG, type TestApp } from '../../test/test-app.js';

describe('Plan limits', () => {
  let app: TestApp['app'];
  let prisma: TestApp['prisma'];
  let signInAs: TestApp['signInAs'];
  let call: TestApp['call'];

  const onPlan = (plan: string | null, { projects = 0, members = 0 }) => {
    prisma.organization.findUnique.mockResolvedValue({ id: ORG, plan });
    prisma.project.count.mockResolvedValue(projects);
    prisma.organizationMember.count.mockResolvedValue(members);
  };
  const createProject = () => call('post', '/projects', { name: 'Website', organizationId: ORG });
  const invite = () => call('post', '/teams', { email: 'a@example.com', role: 'MEMBER' });

  beforeEach(async () => {
    ({ app, prisma, signInAs, call } = await createTestApp());
    signInAs('ADMIN');
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ item: { amount: 49900, currency: 'INR' } })));
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    await app.close();
  });

  it.each([
    ['FREE', 2, 201], ['FREE', 3, 403], ['FREE', 8, 403], [null, 3, 403], ['PRO', 500, 201], ['ENTERPRISE', 500, 201],
  ])('on plan %s with %i projects, creating another answers %i', async (plan, projects, status) => {
    onPlan(plan, { projects });
    await createProject().expect(status);
    expect(prisma.project.count).not.toHaveBeenCalledWith({ where: { organizationId: undefined } });
    expect(prisma.project.create).toHaveBeenCalledTimes(status === 201 ? 1 : 0);
  });

  it.each([
    ['FREE', 4, 201], ['FREE', 5, 403], ['PRO', 24, 201], ['PRO', 25, 403], ['ENTERPRISE', 500, 201],
  ])('on plan %s with %i members, inviting another answers %i', async (plan, members, status) => {
    onPlan(plan, { members });
    await invite().expect(status);
    expect(prisma.organizationMember.create).toHaveBeenCalledTimes(status === 201 ? 1 : 0);
  });

  it('says which limit was reached', async () => {
    onPlan('FREE', { projects: 3, members: 5 });
    expect((await createProject()).body).toMatchObject({
      code: 'PLAN_LIMIT_REACHED', message: 'The Free plan is limited to 3 projects.',
    });
    expect((await invite()).body.message).toBe('The Free plan is limited to 5 members, including open invitations.');
  });

  it('still allows editing and deleting over the limit, as after a downgrade', async () => {
    onPlan('FREE', { projects: 10 });
    prisma.project.findFirst.mockResolvedValue({ id: 'p', assigneeId: null });
    await call('patch', '/projects/p', { name: 'x' }).expect(200);
    await call('delete', '/projects/p').expect(200);
  });

  it.each([
    ['by link', '/teams/accept-invite', { token: 'tok' }], ['by id', '/teams/i/accept', {}],
  ])('an invite accepted %s needs a free place among the members', async (_, path, body) => {
    prisma.organizationMember.findUnique.mockResolvedValue({
      id: 'i', email: 'me@example.com', status: 'PENDING', organizationId: ORG, inviteExpiresAt: null,
    });
    onPlan('FREE', { members: 5 });
    const res = await call('post', path, body).expect(403);
    expect(res.body.message).toBe('This organization has reached the member limit of its plan.');
    expect(prisma.organizationMember.count).toHaveBeenCalledWith({ where: { organizationId: ORG, status: 'ACCEPTED' } });
    onPlan('FREE', { members: 4 });
    await call('post', path, body).expect(201);
  });

  it('shows the plan, its use, and what every plan includes', async () => {
    onPlan('FREE', { projects: 2, members: 4 });
    const { body } = await call('get', '/billing').expect(200);
    expect(body).toEqual({
      plan: 'FREE',
      usage: { projects: 2, members: 4 },
      plans: [
        { plan: 'FREE', maxProjects: 3, maxMembers: 5 },
        { plan: 'PRO', maxProjects: null, maxMembers: 25 },
        { plan: 'ENTERPRISE', maxProjects: null, maxMembers: null },
      ],
      proPrice: { amount: 49900, currency: 'INR' },
      testMode: true,
      subscription: null,
    });
    expect(prisma.project.count).toHaveBeenCalledWith({ where: { organizationId: ORG } });
    // Open invitations hold a place; expired ones do not
    expect(prisma.organizationMember.count).toHaveBeenCalledWith({
      where: {
        organizationId: ORG,
        OR: [
          { status: 'ACCEPTED' },
          { status: 'PENDING', OR: [{ inviteExpiresAt: null }, { inviteExpiresAt: { gt: expect.any(Date) } }] },
        ],
      },
    });
  });

  it.each(['MEMBER', 'VIEWER', null])('billing is hidden from %s', async role => {
    signInAs(role);
    await call('get', '/billing').expect(403);
  });
});
