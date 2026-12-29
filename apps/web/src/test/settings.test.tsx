import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import DangerZonePage from '@/app/(dashboard)/settings/danger-zone/page';
import GeneralSettingsPage from '@/app/(dashboard)/settings/general/page';
import { useAuthStore } from '@/store/useAuthStore';
import { fail, fakeApi } from './fakeApi';
import { currentPath, goTo } from './navigation';
import { ACME, person, renderPage, signIn } from './render';

const ORGANIZATION = `/organizations/${ACME}`;
const acme = { id: ACME, name: 'Acme', plan: 'FREE', logoPath: null };
const load = { [`GET ${ORGANIZATION}`]: acme };
const sidebarEntry = () => useAuthStore.getState().user!.organizations![0].organizations;

describe('general settings', () => {
  it('renames the organization, in the sidebar too', async () => {
    const api = fakeApi({ ...load, [`PATCH ${ORGANIZATION}`]: { ...acme, name: 'Acme Two' } });
    signIn(person('ADMIN'));
    const ui = renderPage(<GeneralSettingsPage />);
    const save = await screen.findByRole('button', { name: 'Save Changes' });
    expect(save).toBeDisabled();
    await ui.type(screen.getByLabelText('Name'), ' Two');
    await ui.click(save);

    expect(await screen.findByText('Settings saved')).toBeInTheDocument();
    expect(api.sent(`PATCH ${ORGANIZATION}`)).toMatchObject([{ body: { name: 'Acme Two' } }]);
    expect(sidebarEntry()).toMatchObject({ name: 'Acme Two' });
  });

  it.each(['MEMBER', 'VIEWER'] as const)('is read-only for a %s', async (role) => {
    fakeApi(load);
    signIn(person(role));
    renderPage(<GeneralSettingsPage />);

    expect(await screen.findByLabelText('Name')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save Changes' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Upload Logo' })).not.toBeInTheDocument();
  });

  const logo = new File(['x'], 'logo.png', { type: 'image/png' });
  const fileInput = () => document.querySelector<HTMLInputElement>('input[type=file]')!;

  it('uploads a logo, and shows it in the sidebar', async () => {
    const api = fakeApi({ ...load, [`POST ${ORGANIZATION}/avatar`]: { url: 'https://files.example.com/logo.png' } });
    signIn(person('OWNER'));
    const ui = renderPage(<GeneralSettingsPage />);
    await screen.findByRole('button', { name: 'Upload Logo' });
    await ui.upload(fileInput(), logo);

    expect(await screen.findByText('Logo updated')).toBeInTheDocument();
    const [{ body }] = api.sent(`POST ${ORGANIZATION}/avatar`);
    expect((body as FormData).get('file')).toMatchObject({ name: 'logo.png', type: 'image/png' });
    expect(sidebarEntry()).toMatchObject({ logo_path: 'https://files.example.com/logo.png' });
  });

  it('only offers image types that the API accepts', async () => {
    fakeApi(load);
    signIn(person('OWNER'));
    renderPage(<GeneralSettingsPage />);
    await screen.findByRole('button', { name: 'Upload Logo' });
    expect(fileInput().accept).toBe('image/png,image/jpeg,image/gif,image/webp');
  });

  it('shows why a logo was refused', async () => {
    fakeApi({ ...load, [`POST ${ORGANIZATION}/avatar`]: fail(400, 'Bucket not found') });
    signIn(person('OWNER'));
    const ui = renderPage(<GeneralSettingsPage />);
    await screen.findByRole('button', { name: 'Upload Logo' });
    await ui.upload(fileInput(), logo);

    expect(await screen.findByText('Bucket not found')).toBeInTheDocument();
  });
});

describe('deleting the organization', () => {
  beforeEach(() => goTo('/settings/danger-zone'));

  it.each(['ADMIN', 'MEMBER', 'VIEWER'] as const)('is not offered to a %s', (role) => {
    fakeApi(load);
    signIn(person(role));
    renderPage(<DangerZonePage />);

    expect(screen.getByText('Only an owner can delete the organization.')).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('needs the exact name, then signs out', async () => {
    const api = fakeApi({ ...load, [`DELETE ${ORGANIZATION}`]: {}, 'POST /auth/logout': {} });
    signIn(person('OWNER'));
    const ui = renderPage(<DangerZonePage />);
    await screen.findByText('Acme');
    await ui.click(screen.getByRole('button', { name: 'Delete Organization' }));
    const dialog = await screen.findByRole('alertdialog');
    const confirm = within(dialog).getByRole('button', { name: 'Delete Organization' });

    await ui.type(within(dialog).getByRole('textbox'), 'acme');
    expect(confirm).toBeDisabled();
    await ui.clear(within(dialog).getByRole('textbox'));
    await ui.type(within(dialog).getByRole('textbox'), 'Acme');
    await ui.click(confirm);

    await waitFor(() => expect(currentPath()).toBe('/login'));
    expect(api.sent(`DELETE ${ORGANIZATION}`)).toHaveLength(1);
  });
});
