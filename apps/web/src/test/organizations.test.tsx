import { useQuery } from '@tanstack/react-query';
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import OnboardingPage from '@/app/(auth)/onboarding/page';
import DashboardLayout from '@/app/(dashboard)/layout';
import { apiClient } from '@/lib/api/apiClient';
import { useAuthStore } from '@/store/useAuthStore';
import { fail, fakeApi } from './fakeApi';
import { currentPath, goTo } from './navigation';
import { ACME, BETA, person, renderPage, signIn } from './render';

/** Stands in for any page that loads data for the selected organization. */
function DataPage() {
  const { data } = useQuery({ queryKey: ['data'], queryFn: async () => (await apiClient.get<string>('/data')).data });
  return <p>{data ?? 'Waiting for data'}</p>;
}
const dataPerOrganization = {
  'GET /data': ({ organizationId }: { organizationId?: string }) => `Data of ${organizationId}`,
};

function openApp(path: string) {
  goTo(path);
  return renderPage(<DashboardLayout><DataPage /></DashboardLayout>);
}
const menuNames = () => screen.getAllByRole('button').map((button) => button.textContent);

describe('opening the app', () => {
  it('sends people who are not signed in to the login page', async () => {
    fakeApi({ 'GET /auth/me': fail(401, 'Unauthorized') });
    openApp('/dashboard');

    await waitFor(() => expect(currentPath()).toBe('/login'));
    expect(screen.queryByText(/data/i)).not.toBeInTheDocument();
  });

  it('sends people without an organization to create one', async () => {
    fakeApi({ 'GET /auth/me': { user: { id: 'me', name: 'Me', email: 'me@example.com', organizations: [] } } });
    openApp('/dashboard');

    await waitFor(() => expect(currentPath()).toBe('/onboarding'));
  });

  it('stays on the page to create one after a refresh', async () => {
    fakeApi({ 'GET /auth/me': { user: { id: 'me', name: 'Me', email: 'me@example.com', organizations: [] } } });
    goTo('/onboarding');
    renderPage(<OnboardingPage />);

    expect(await screen.findByLabelText('Organization Name')).toBeVisible();
    expect(currentPath()).toBe('/onboarding');
  });

  it('sends people who are not signed in from there to the login page', async () => {
    fakeApi({ 'GET /auth/me': fail(401, 'Unauthorized') });
    goTo('/onboarding');
    renderPage(<OnboardingPage />);

    await waitFor(() => expect(currentPath()).toBe('/login'));
  });

  it('keeps the organization that was selected last time', async () => {
    localStorage.setItem('activeOrgId', BETA);
    fakeApi({ 'GET /auth/me': { user: person('OWNER', 'MEMBER') }, ...dataPerOrganization });
    openApp('/dashboard');

    expect(await screen.findByText(`Data of ${BETA}`)).toBeVisible();
    expect(screen.getByText('Me (MEMBER)')).toBeVisible();
  });

  it('falls back to another organization after being removed from the selected one', async () => {
    localStorage.setItem('activeOrgId', 'org-removed');
    fakeApi({ 'GET /auth/me': { user: person('ADMIN') }, ...dataPerOrganization });
    openApp('/dashboard');

    expect(await screen.findByText(`Data of ${ACME}`)).toBeVisible();
  });

  it.each(['OWNER', 'ADMIN'] as const)('shows Users and Teams to an %s', async (role) => {
    fakeApi(dataPerOrganization);
    signIn(person(role));
    openApp('/dashboard');
    await screen.findByText(`Data of ${ACME}`);

    expect(menuNames()).toEqual(expect.arrayContaining(['Users', 'Teams', 'Projects']));
  });

  it.each(['MEMBER', 'VIEWER'] as const)('hides Users and Teams from a %s', async (role) => {
    fakeApi(dataPerOrganization);
    signIn(person(role));
    openApp('/dashboard');
    await screen.findByText(`Data of ${ACME}`);

    expect(menuNames()).toContain('Projects');
    expect(menuNames()).not.toContain('Users');
    expect(menuNames()).not.toContain('Teams');
  });

  it('forgets the person on logout', async () => {
    const api = fakeApi({ ...dataPerOrganization, 'POST /auth/logout': {} });
    signIn(person('OWNER'));
    const ui = openApp('/dashboard');
    await ui.click(await screen.findByRole('button', { name: 'Logout' }));

    await waitFor(() => expect(currentPath()).toBe('/login'));
    expect(api.sent('POST /auth/logout')).toHaveLength(1);
    expect(useAuthStore.getState().user).toBeNull();
    expect(localStorage.getItem('activeOrgId')).toBeNull();
    expect(localStorage.getItem('auth-storage')).not.toContain('me@example.com');
  });
});

describe('switching organization', () => {
  async function switchTo(name: string, path: string) {
    signIn(person('OWNER', 'MEMBER'));
    const ui = openApp(path);
    await screen.findByText(`Data of ${ACME}`);
    await ui.click(screen.getByRole('button', { name: /Acme/ }));
    await ui.click(await screen.findByRole('menuitem', { name }));
    return ui;
  }

  it('reloads the data for the new organization', async () => {
    const api = fakeApi(dataPerOrganization);
    await switchTo('B Beta', '/dashboard');

    expect(await screen.findByText(`Data of ${BETA}`)).toBeVisible();
    expect(screen.queryByText(`Data of ${ACME}`)).not.toBeInTheDocument();
    expect(api.sent('GET /data').map((request) => request.organizationId)).toEqual([ACME, BETA]);
    expect(currentPath()).toBe('/dashboard');
  });

  it.each([
    ['/users', '/dashboard'], // members may not see it
    ['/settings/danger-zone', '/settings/general'], // for owners only
    ['/projects/1', '/projects'], // belongs to the previous organization
  ])('leaves %s for %s', async (from, to) => {
    fakeApi(dataPerOrganization);
    await switchTo('B Beta', from);

    await waitFor(() => expect(currentPath()).toBe(to));
    expect(await screen.findByText(`Data of ${BETA}`)).toBeVisible();
  });
});

describe('creating an organization', () => {
  const created = { id: 'org-new', name: 'New Co', logoPath: null };

  it('opens the new one, as its owner, when added from the switcher', async () => {
    const api = fakeApi({ ...dataPerOrganization, 'POST /organizations': created });
    signIn(person('MEMBER'));
    const ui = openApp('/projects');
    await ui.click(await screen.findByRole('button', { name: /Acme/ }));
    await ui.click(await screen.findByRole('menuitem', { name: 'Add organization' }));
    const dialog = await screen.findByRole('dialog');
    await ui.type(within(dialog).getByLabelText('Name'), 'New Co');
    await ui.click(within(dialog).getByRole('button', { name: 'Create' }));

    expect(await screen.findByText('Data of org-new')).toBeInTheDocument();
    expect(api.sent('POST /organizations')).toMatchObject([{ body: { name: 'New Co' } }]);
    expect(screen.getByText('Me (OWNER)')).toBeInTheDocument();
    expect(currentPath()).toBe('/dashboard');
  });

  it('opens the dashboard after the first one', async () => {
    fakeApi({ 'POST /organizations': created });
    signIn({ id: 'me', email: 'me@example.com', organizations: [] });
    const ui = renderPage(<OnboardingPage />);
    await ui.type(screen.getByLabelText('Organization Name'), 'New Co{Enter}');

    await waitFor(() => expect(currentPath()).toBe('/dashboard'));
    expect(screen.getByLabelText('Organization Name')).toBeInTheDocument(); // no blank screen meanwhile
    expect(useAuthStore.getState().user).toMatchObject({ organizationId: 'org-new', role: 'OWNER' });
  });

  it('keeps the form and shows the reason when it fails', async () => {
    fakeApi({ 'POST /organizations': fail(400, 'Name is too long') });
    signIn({ id: 'me', email: 'me@example.com', organizations: [] });
    const ui = renderPage(<OnboardingPage />);
    await ui.type(screen.getByLabelText('Organization Name'), 'New Co{Enter}');

    expect(await screen.findByText('Name is too long')).toBeVisible();
    expect(screen.getByLabelText('Organization Name')).toHaveValue('New Co');
  });
});
