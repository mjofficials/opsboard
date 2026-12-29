import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import ProjectsPage from '@/app/(dashboard)/projects/page';
import BillingPage from '@/app/(dashboard)/settings/billing/page';
import { fail, fakeApi } from './fakeApi';
import { person, renderPage, signIn } from './render';

const billing = (plan: string, projects: number, members: number) => ({
  plan,
  usage: { projects, members },
  plans: [
    { plan: 'FREE', maxProjects: 3, maxMembers: 5 },
    { plan: 'PRO', maxProjects: null, maxMembers: 25 },
    { plan: 'ENTERPRISE', maxProjects: null, maxMembers: null },
  ],
  proPrice: null,
  testMode: true,
  subscription: null,
});

describe('billing page', () => {
  const open = (answer: unknown) => {
    fakeApi({ 'GET /billing': answer });
    signIn(person('OWNER'));
    renderPage(<BillingPage />);
  };

  it('shows how much of the plan is used', async () => {
    open(billing('FREE', 2, 4));
    expect(await screen.findByText('2 of 3')).toBeInTheDocument();
    expect(screen.getByText('4 of 5')).toBeInTheDocument();
  });

  it('shows no limit where the plan has none', async () => {
    open(billing('PRO', 12, 4));
    expect(await screen.findByText('12, no limit')).toBeInTheDocument();
    expect(screen.getByText('4 of 25')).toBeInTheDocument();
  });

  it('lists what each plan includes and marks the current one', async () => {
    open(billing('PRO', 1, 1));
    const plans = within(await screen.findByRole('list', { name: 'Plans' })).getAllByRole('listitem');
    expect(plans.map((plan) => plan.textContent)).toEqual([
      'FreeUp to 3 projects and 5 members',
      'ProCurrent planUnlimited projects and up to 25 members',
      'EnterpriseUnlimited projects and members',
    ]);
  });

  it('says so when it cannot be loaded', async () => {
    open(fail(500, 'Internal server error'));
    expect(await screen.findByText('Could not load your billing details. Please try again.')).toBeInTheDocument();
  });
});

it('shows the plan limit when a project cannot be created', async () => {
  fakeApi({
    'GET /projects': [], 'GET /users': [], 'POST /projects': fail(403, 'The Free plan is limited to 3 projects.'),
  });
  signIn(person('ADMIN'));
  const ui = renderPage(<ProjectsPage />);
  await ui.click(await screen.findByRole('button', { name: 'Create Project' }));
  const sheet = await screen.findByRole('dialog');
  await ui.type(within(sheet).getAllByRole('textbox')[0], 'Website');
  await ui.click(within(sheet).getByRole('button', { name: 'Create Project' }));

  expect(await screen.findByText('The Free plan is limited to 3 projects.')).toBeInTheDocument();
});
