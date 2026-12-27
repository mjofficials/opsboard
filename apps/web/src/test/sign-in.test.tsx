import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import ForgotPasswordPage from '@/app/(auth)/forgot-password/page';
import LoginPage from '@/app/(auth)/login/page';
import RegisterPage from '@/app/(auth)/register/page';
import VerifyEmailPage from '@/app/(auth)/verify-email/page';
import { useAuthStore } from '@/store/useAuthStore';
import { fail, fakeApi } from './fakeApi';
import { currentPath, goTo } from './navigation';
import { person, renderPage } from './render';

const signedOut = { 'GET /auth/me': fail(401, 'Unauthorized') };

describe('signing in', () => {
  beforeEach(() => goTo('/login'));

  async function submit(email: string, password: string) {
    const ui = renderPage(<LoginPage />);
    const button = await screen.findByRole('button', { name: 'Sign in' });
    await waitFor(() => expect(button).toBeEnabled());
    await ui.type(screen.getByLabelText('Email'), email);
    await ui.type(screen.getByLabelText('Password'), password);
    await ui.click(button);
    return { ui, button };
  }

  it('opens the dashboard, and blocks the button while waiting', async () => {
    let answer!: (value: unknown) => void;
    const api = fakeApi({ ...signedOut, 'POST /auth/login': () => new Promise((resolve) => { answer = resolve; }) });
    const { button } = await submit('me@example.com', 'secret1');

    await waitFor(() => expect(button).toBeDisabled());
    expect(button).toContainElement(screen.getByRole('status'));
    answer({ user: person('ADMIN') });

    await waitFor(() => expect(currentPath()).toBe('/dashboard'));
    expect(api.sent('POST /auth/login')).toMatchObject([{ body: { email: 'me@example.com', password: 'secret1' } }]);
    expect(useAuthStore.getState().user).toMatchObject({ email: 'me@example.com', role: 'ADMIN' });
  });

  it('shows why it failed, and stays on the page', async () => {
    fakeApi({ ...signedOut, 'POST /auth/login': fail(401, 'Invalid credentials') });
    await submit('me@example.com', 'wrong');

    expect(await screen.findByText('Invalid credentials')).toBeVisible();
    expect(currentPath()).toBe('/login');
    expect(screen.queryByRole('button', { name: 'Send a new link' })).not.toBeInTheDocument();
  });

  it('offers a new link when the email is not confirmed', async () => {
    const api = fakeApi({
      ...signedOut,
      'POST /auth/login': fail(403, 'Please confirm your email', { code: 'EMAIL_NOT_VERIFIED' }),
      'POST /auth/resend-verification': {},
    });
    const { ui } = await submit('me@example.com', 'secret1');
    await ui.click(await screen.findByRole('button', { name: 'Send a new link' }));

    expect(await screen.findByText('Check your email')).toBeInTheDocument();
    expect(api.sent('POST /auth/resend-verification')).toMatchObject([{ body: { email: 'me@example.com' } }]);
  });

  it('checks the email address before asking the API', async () => {
    const api = fakeApi(signedOut);
    await submit('not-an-email', 'secret1');

    expect(await screen.findByText('Invalid email address')).toBeVisible();
    expect(api.sent('POST /auth/login')).toEqual([]);
  });
});

describe('registering', () => {
  async function submit(password: string) {
    const ui = renderPage(<RegisterPage />);
    const button = await screen.findByRole('button', { name: 'Create account' });
    await waitFor(() => expect(button).toBeEnabled());
    await ui.type(screen.getByLabelText('Full Name'), 'Me');
    await ui.type(screen.getByLabelText('Email'), 'me@example.com');
    await ui.type(screen.getByLabelText('Password'), password);
    await ui.click(button);
  }

  it('asks to confirm the email instead of signing in', async () => {
    fakeApi({ ...signedOut, 'POST /auth/register': { emailVerificationRequired: true } });
    await submit('secret1');

    expect(await screen.findByText('Check your email')).toBeVisible();
    expect(screen.getByText('me@example.com')).toBeVisible();
    expect(useAuthStore.getState().user).toBeNull();
  });

  it('refuses a short password', async () => {
    const api = fakeApi(signedOut);
    await submit('12345');

    expect(await screen.findByText('Password must be at least 6 characters')).toBeVisible();
    expect(api.sent('POST /auth/register')).toEqual([]);
  });
});

describe('links in emails', () => {
  it('confirms the email only after a click, because mail programs open links to scan them', async () => {
    goTo('/verify-email?token=abc');
    const api = fakeApi({ ...signedOut, 'POST /auth/verify-email': {} });
    const ui = renderPage(<VerifyEmailPage />);
    const button = await screen.findByRole('button', { name: 'Confirm my email' });
    await waitFor(() => expect(api.sent('GET /auth/me')).toHaveLength(1));
    expect(api.sent('POST /auth/verify-email')).toEqual([]);

    await ui.click(button);
    expect(await screen.findByText('Email confirmed')).toBeVisible();
    expect(api.sent('POST /auth/verify-email')).toMatchObject([{ body: { token: 'abc' } }]);
  });

  it('says so when a confirmation link has expired', async () => {
    goTo('/verify-email?token=old');
    fakeApi({ ...signedOut, 'POST /auth/verify-email': fail(400, 'This link is invalid or has expired.') });
    const ui = renderPage(<VerifyEmailPage />);
    await ui.click(await screen.findByRole('button', { name: 'Confirm my email' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('This link is invalid or has expired.');
  });

  it('sends a password reset link', async () => {
    const api = fakeApi({ ...signedOut, 'POST /auth/forgot-password': {} });
    const ui = renderPage(<ForgotPasswordPage />);
    await ui.type(await screen.findByLabelText('Email'), 'me@example.com{Enter}');

    expect(await screen.findByText(/check your email/i)).toBeVisible();
    expect(api.sent('POST /auth/forgot-password')).toMatchObject([{ body: { email: 'me@example.com' } }]);
  });
});
