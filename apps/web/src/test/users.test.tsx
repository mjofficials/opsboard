import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import UsersPage from '@/app/(dashboard)/users/page';
import type { UserRole } from '@/features/auth/types';
import { fail, fakeApi } from './fakeApi';
import { person, renderPage, signIn } from './render';

const user = (id: string, name: string, role: UserRole) => ({
  id, name, role, email: `${id}@example.com`, status: 'ACTIVE', createdAt: '2026-12-27T12:00:00',
});
const usersWith = (myRole: UserRole) => ({
  'GET /users': [user('me', 'Me', myRole), user('olga', 'Olga', 'OWNER'), user('mia', 'Mia', 'MEMBER')],
  'GET /users/me': user('me', 'Me', myRole),
  'GET /users/mia': user('mia', 'Mia', 'MEMBER'),
});

async function openMenu(ui: ReturnType<typeof renderPage>, name: string) {
  const row = (await screen.findByRole('button', { name })).closest('tr')!;
  await ui.click(within(row).getAllByRole('button').at(-1)!);
  await screen.findByRole('menu');
}
const menuItems = () => screen.getAllByRole('menuitem').map((item) => item.textContent);

describe('users page', () => {
  it.each([
    ['ADMIN', 'Olga', ['View']],
    ['ADMIN', 'Mia', ['View', 'Edit', 'Delete']],
    ['ADMIN', 'Me', ['View', 'Edit']],
    ['OWNER', 'Olga', ['View', 'Edit', 'Delete']],
    ['OWNER', 'Me', ['View', 'Edit']],
    ['MEMBER', 'Mia', ['View']],
  ] as const)('as %s, the menu of %s has %j', async (role, name, items) => {
    fakeApi(usersWith(role));
    signIn(person(role));
    const ui = renderPage(<UsersPage />);
    await openMenu(ui, name);

    expect(menuItems()).toEqual(items);
  });

  it('shows dates as DD-MM-YYYY', async () => {
    fakeApi(usersWith('ADMIN'));
    signIn(person('ADMIN'));
    renderPage(<UsersPage />);

    expect(await screen.findAllByText('27-12-2026')).toHaveLength(3);
  });

  it('removes someone only after confirming', async () => {
    const api = fakeApi({ ...usersWith('ADMIN'), 'DELETE /users/mia': {} });
    signIn(person('ADMIN'));
    const ui = renderPage(<UsersPage />);
    await openMenu(ui, 'Mia');
    await ui.click(screen.getByRole('menuitem', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(api.sent('DELETE /users/mia')).toEqual([]);

    await ui.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('User removed from organization')).toBeInTheDocument();
    expect(api.sent('DELETE /users/mia')).toHaveLength(1);
    await waitFor(() => expect(api.sent('GET /users')).toHaveLength(2)); // the list is loaded again
  });

  it("does not let an admin touch someone else's email", async () => {
    const api = fakeApi({ ...usersWith('ADMIN'), 'PATCH /users/mia': {} });
    signIn(person('ADMIN'));
    const ui = renderPage(<UsersPage />);
    await openMenu(ui, 'Mia');
    await ui.click(screen.getByRole('menuitem', { name: 'Edit' }));
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByLabelText(/Email/)).toBeDisabled();

    await ui.clear(within(sheet).getByLabelText(/Name/));
    await ui.type(within(sheet).getByLabelText(/Name/), 'Mia Two');
    await ui.click(within(sheet).getByRole('button', { name: 'Save Changes' }));
    expect(await screen.findByText('User updated successfully')).toBeInTheDocument();
    expect(api.sent('PATCH /users/mia')[0].body).toEqual({ name: 'Mia Two', role: 'MEMBER', status: 'ACTIVE' });
  });

  it('lets people change their own email, but not their role or status', async () => {
    const api = fakeApi({ ...usersWith('ADMIN'), 'PATCH /users/me': {} });
    signIn(person('ADMIN'));
    const ui = renderPage(<UsersPage />);
    await openMenu(ui, 'Me');
    await ui.click(screen.getByRole('menuitem', { name: 'Edit' }));
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).queryByText('Role')).not.toBeInTheDocument();
    expect(within(sheet).queryByText('Status')).not.toBeInTheDocument();

    await ui.clear(within(sheet).getByLabelText(/Email/));
    await ui.type(within(sheet).getByLabelText(/Email/), 'new@example.com');
    await ui.click(within(sheet).getByRole('button', { name: 'Save Changes' }));
    expect(await screen.findByText(/link we sent to new@example.com/)).toBeInTheDocument();
    expect(api.sent('PATCH /users/me')[0].body).toEqual({ name: 'Me', email: 'new@example.com' });
  });

  it('shows why a change was refused, and keeps the form open', async () => {
    fakeApi({ ...usersWith('ADMIN'), 'PATCH /users/mia': fail(403, 'Not allowed') });
    signIn(person('ADMIN'));
    const ui = renderPage(<UsersPage />);
    await openMenu(ui, 'Mia');
    await ui.click(screen.getByRole('menuitem', { name: 'Edit' }));
    await ui.click(await screen.findByRole('button', { name: 'Save Changes' }));

    expect(await screen.findByText('Not allowed')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeInTheDocument();
  });
});
