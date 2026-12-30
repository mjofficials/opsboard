import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import RegisterPage from '@/app/(auth)/register/page';
import LandingPage from '@/app/(public)/page';
import PrivacyPage from '@/app/(public)/privacy/page';
import PublicLayout from '@/app/(public)/layout';
import { useAuthStore } from '@/store/useAuthStore';
import { fail, fakeApi } from './fakeApi';
import { person, renderPage, signIn } from './render';

const open = (page: React.ReactNode) => render(<PublicLayout>{page}</PublicLayout>);
const link = (name: string) => screen.getByRole('link', { name });

afterEach(() => useAuthStore.setState({ user: null }));

describe('landing page', () => {
  it('says what Opsboard is, and leads to signing up or in', () => {
    fakeApi({}); // makes no requests: the API can take a while to wake up
    open(<LandingPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Projects, tickets and teams in one place' })).toBeInTheDocument();
    expect(link('Get started free')).toHaveAttribute('href', '/register');
    expect(link('Sign in')).toHaveAttribute('href', '/login');
  });

  it('leads people who are signed in to their dashboard', () => {
    signIn(person('MEMBER'));
    open(<LandingPage />);
    for (const button of screen.getAllByRole('link', { name: 'Open dashboard' })) {
      expect(button).toHaveAttribute('href', '/dashboard');
    }
    expect(screen.queryByRole('link', { name: 'Sign in' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Get started/ })).not.toBeInTheDocument();
  });

  it('says that paying for Pro is only a demo', () => {
    open(<LandingPage />);
    expect(screen.getByText(/no real money is charged/)).toBeInTheDocument();
  });

  // These pages never check who is signed in, so the loading screen would stay on top of them
  it('is not covered by the loading screen', () => {
    const { container } = open(<LandingPage />);
    expect(container.querySelector('[data-hide-loader]')).toBeInTheDocument();
  });
});

describe('privacy policy', () => {
  it('can be found from the landing page and when signing up', async () => {
    open(<LandingPage />);
    expect(link('Privacy')).toHaveAttribute('href', '/privacy');
    fakeApi({ 'GET /auth/me': fail(401, 'Unauthorized') });
    renderPage(<RegisterPage />);
    expect(await screen.findByRole('link', { name: 'privacy policy' })).toHaveAttribute('href', '/privacy');
  });

  it('names every service that receives data, and how to get in touch', () => {
    open(<PrivacyPage />);
    for (const service of ['Vercel', 'Render', 'Supabase', 'Resend', 'Razorpay']) {
      expect(screen.getByText(service)).toBeInTheDocument();
    }
    expect(screen.getByText(/Stores the database/)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'hello@opsboard.co.in' })[0]).toHaveAttribute('href', 'mailto:hello@opsboard.co.in');
  });
});
