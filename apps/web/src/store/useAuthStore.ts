import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { AuthState, Session, User } from '@/features/auth/types';

interface AuthStore extends AuthState {
  setAuthSession: (payload: { session: Session | null; user: User | null }) => void;
  setAuthLoading: () => void;
  setAuthError: (error: string) => void;
  clearAuthError: () => void;
  clearAuthSession: () => void;
  setActiveOrganization: (orgId: string) => void;
  updateOrganization: (orgId: string, changes: { name?: string; logo_path?: string }) => void;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      user: null,
      session: null,
      status: 'idle',
      error: null,
      isInitialized: false,

      setAuthSession: (payload) => set(() => {
        let newUser = payload.user;
        if (newUser && typeof window !== 'undefined') {
          const storedOrgId = localStorage.getItem('activeOrgId');
          if (storedOrgId) {
            const isMember = newUser.organizations?.some(
              (org) => org.organizationId === storedOrgId
            );
            if (isMember) {
              newUser = { ...newUser, organizationId: storedOrgId };
              const selectedOrg = newUser.organizations?.find(
                (org) => org.organizationId === storedOrgId
              );
              if (selectedOrg) {
                newUser.role = selectedOrg.role;
              }
            } else {
              localStorage.removeItem('activeOrgId');
              if (newUser.organizations?.length) {
                const firstOrg = newUser.organizations[0];
                newUser = { ...newUser, organizationId: firstOrg.organizationId, role: firstOrg.role };
                localStorage.setItem('activeOrgId', firstOrg.organizationId);
              }
            }
          } else if (newUser.organizationId) {
            localStorage.setItem('activeOrgId', newUser.organizationId);
            const selectedOrg = newUser.organizations?.find(
              (org) => org.organizationId === newUser?.organizationId
            );
            if (selectedOrg) {
              newUser = { ...newUser, role: selectedOrg.role };
            }
          } else if (newUser.organizations?.length) {
            const firstOrg = newUser.organizations[0];
            newUser = { ...newUser, organizationId: firstOrg.organizationId, role: firstOrg.role };
            localStorage.setItem('activeOrgId', firstOrg.organizationId);
          }
        }
        return {
          session: payload.session,
          user: newUser,
          status: 'succeeded',
          isInitialized: true,
          error: null,
        };
      }),

      setAuthLoading: () => set({ status: 'loading', error: null }),

      setAuthError: (error) => set({ status: 'failed', isInitialized: true, error }),

      clearAuthError: () => set({ error: null, status: 'idle' }),

      clearAuthSession: () => {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('activeOrgId');
        }
        set({
          session: null,
          user: null,
          status: 'idle',
          isInitialized: true,
          error: null,
        });
      },

      setActiveOrganization: (orgId: string) => set((state) => {
        if (!state.user) return state;
        
        const newUser = { ...state.user, organizationId: orgId };
        const selectedOrg = newUser.organizations?.find(
          (org) => org.organizationId === orgId
        );
        if (selectedOrg) {
          newUser.role = selectedOrg.role;
        }

        if (typeof window !== 'undefined') {
          localStorage.setItem('activeOrgId', orgId);
        }

        return { user: newUser };
      }),

      // Login and session responses hold these fields in different places, so set both
      updateOrganization: (orgId, changes) => set((state) => state.user ? {
        user: {
          ...state.user,
          organizations: state.user.organizations?.map((org) => org.organizationId === orgId
            ? { ...org, ...changes, organizations: { name: '', ...org.organizations, ...changes } }
            : org),
        },
      } : state),
    }),
    {
      name: 'auth-storage', // zustand persist handles localStorage for the store
      partialize: (state) => ({ user: state.user, session: state.session }), // only persist user/session
    }
  )
);
