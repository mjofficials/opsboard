import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Toaster } from '@/components/ui/sonner';
import type { User, UserRole } from '@/features/auth/types';
import { useAuthStore } from '@/store/useAuthStore';

export const ACME = 'org-acme';
export const BETA = 'org-beta';

/** The signed-in person: "Me", in Acme, and in Beta too if a role there is given. */
export function person(role: UserRole, roleInBeta?: UserRole): User {
  return {
    id: 'me',
    name: 'Me',
    email: 'me@example.com',
    organizationId: ACME,
    role,
    organizations: [
      { organizationId: ACME, role, organizations: { name: 'Acme' } },
      ...(roleInBeta ? [{ organizationId: BETA, role: roleInBeta, organizations: { name: 'Beta' } }] : []),
    ],
  };
}

/** Starts the app with this person already signed in, or with nobody for null. */
export function signIn(user: User | null) {
  useAuthStore.getState().setAuthSession({ session: null, user });
}

export function renderPage(page: React.ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } });
  const ui = userEvent.setup();
  render(<QueryClientProvider client={queryClient}>{page}<Toaster /></QueryClientProvider>);
  return ui;
}
