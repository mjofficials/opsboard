import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import TeamsPage from '@/app/(dashboard)/teams/page';
import { fail, fakeApi } from './fakeApi';
import { person, renderPage, signIn } from './render';

const member = (id: string, status: string, changes = {}) => ({
  id, status, email: `${id}@example.com`, role: 'VIEWER', organizationId: 'org-acme',
  createdAt: '2026-12-01T12:00:00', inviteExpiresAt: '2026-12-08T12:00:00', ...changes,
});
const team = [
  member('waiting', 'PENDING'), member('late', 'EXPIRED'), member('no', 'REJECTED'), member('joined', 'ACCEPTED'),
];

async function openMenu(ui: ReturnType<typeof renderPage>, id: string) {
  const row = (await screen.findByText(`${id}@example.com`)).closest('tr')!;
  await ui.click(within(row).getByRole('button'));
  await screen.findByRole('menu');
}

describe('team page', () => {
  it('shows when an unanswered invite expires, but no date for members', async () => {
    fakeApi({ 'GET /teams': team });
    signIn(person('ADMIN'));
    renderPage(<TeamsPage />);

    const row = async (id: string) => (await screen.findByText(`${id}@example.com`)).closest('tr')!;
    expect(within(await row('waiting')).getByText('08-12-2026')).toBeInTheDocument();
    expect(within(await row('late')).getByText('08-12-2026')).toBeInTheDocument();
    expect(within(await row('joined')).queryByText('08-12-2026')).not.toBeInTheDocument();
  });

  it.each([
    ['late', true], ['no', true], ['waiting', false], ['joined', false],
  ])('for %s, offers to send the invite again: %s', async (id, offered) => {
    fakeApi({ 'GET /teams': team });
    signIn(person('ADMIN'));
    const ui = renderPage(<TeamsPage />);
    await openMenu(ui, id);

    expect(!!screen.queryByRole('menuitem', { name: 'Send again' })).toBe(offered);
  });

  it('sends an expired invite again with the same role', async () => {
    const api = fakeApi({ 'GET /teams': team, 'POST /teams': {} });
    signIn(person('ADMIN'));
    const ui = renderPage(<TeamsPage />);
    await openMenu(ui, 'late');
    await ui.click(screen.getByRole('menuitem', { name: 'Send again' }));

    expect(await screen.findByText('Invitation sent again')).toBeInTheDocument();
    expect(api.sent('POST /teams')).toMatchObject([{ body: { email: 'late@example.com', role: 'VIEWER' } }]);
    await waitFor(() => expect(api.sent('GET /teams')).toHaveLength(2));
  });

  it('shows why it could not be sent again', async () => {
    fakeApi({ 'GET /teams': team, 'POST /teams': fail(409, 'Invitation already sent to this email') });
    signIn(person('ADMIN'));
    const ui = renderPage(<TeamsPage />);
    await openMenu(ui, 'late');
    await ui.click(screen.getByRole('menuitem', { name: 'Send again' }));

    expect(await screen.findByText('Invitation already sent to this email')).toBeInTheDocument();
  });
});
