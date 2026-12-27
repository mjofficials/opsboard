import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import InvitePage from '@/app/(auth)/invite/page';
import { useAuthStore } from '@/store/useAuthStore';
import { fail, fakeApi } from './fakeApi';
import { goTo } from './navigation';
import { person, renderPage, signIn } from './render';

const signedOut = { 'GET /auth/me': fail(401, 'Unauthorized') };
const invite = { email: 'me@example.com', organizationName: 'Beta', hasAccount: false };
const ACCEPT = 'POST /teams/accept-invite';
const accepted = { [ACCEPT]: { organizationId: 'org-beta' } };

// Accepting ends by opening the dashboard with a full page load. jsdom cannot do that, and
// prints "Not implemented: navigation". The stored organization shows that it got that far.
const waitUntilJoined = () => waitFor(() => expect(localStorage.getItem('activeOrgId')).toBe('org-beta'));

describe('invitations', () => {
  beforeEach(() => goTo('/invite?token=abc'));

  it('creates an account for the invited address, then accepts', async () => {
    const api = fakeApi({
      ...signedOut, ...accepted, 'GET /invites/abc': invite, 'POST /auth/register': { user: person('MEMBER') },
    });
    const ui = renderPage(<InvitePage />);
    await ui.type(await screen.findByLabelText('Full Name'), 'Me');
    await ui.type(screen.getByLabelText('Password'), 'secret1');
    await ui.click(screen.getByRole('button', { name: 'Create Account & Join' }));

    await waitUntilJoined();
    expect(api.sent('POST /auth/register')).toMatchObject([
      { body: { name: 'Me', email: 'me@example.com', password: 'secret1', inviteToken: 'abc' } },
    ]);
    expect(api.sent(ACCEPT)).toMatchObject([{ body: { token: 'abc' } }]);
  });

  it('asks only for the password when there is an account, and does not accept if it is wrong', async () => {
    const api = fakeApi({
      ...signedOut, 'GET /invites/abc': { ...invite, hasAccount: true }, 'POST /auth/login': fail(401, 'Invalid credentials'),
    });
    const ui = renderPage(<InvitePage />);
    await ui.type(await screen.findByLabelText('Password'), 'wrong');
    expect(screen.queryByLabelText('Full Name')).not.toBeInTheDocument();
    await ui.click(screen.getByRole('button', { name: 'Log in & Join' }));

    expect(await screen.findByText('Invalid credentials')).toBeVisible();
    expect(api.sent(ACCEPT)).toEqual([]);
  });

  it('accepts with one click when signed in', async () => {
    const api = fakeApi({ ...accepted, 'GET /invites/abc': { ...invite, hasAccount: true } });
    signIn(person('MEMBER'));
    const ui = renderPage(<InvitePage />);
    await ui.click(await screen.findByRole('button', { name: 'Accept invitation' }));

    await waitUntilJoined();
    expect(api.sent(ACCEPT)).toHaveLength(1);
  });

  it('asks to log out when signed in as someone else', async () => {
    fakeApi({ 'GET /invites/abc': { ...invite, email: 'other@example.com' }, 'POST /auth/logout': {} });
    signIn(person('MEMBER'));
    const ui = renderPage(<InvitePage />);
    const button = await screen.findByRole('button', { name: 'Log out to continue' });
    expect(screen.queryByRole('button', { name: 'Accept invitation' })).not.toBeInTheDocument();
    await ui.click(button);

    expect(await screen.findByLabelText('Full Name')).toBeVisible();
    expect(useAuthStore.getState().user).toBeNull();
  });

  it('says why an invitation cannot be opened', async () => {
    fakeApi({ ...signedOut, 'GET /invites/abc': fail(400, 'This invitation has expired') });
    renderPage(<InvitePage />);

    expect(await screen.findByText('This invitation has expired')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Go to login' })).toBeVisible();
  });
});
