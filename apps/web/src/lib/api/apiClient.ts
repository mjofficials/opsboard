import axios from 'axios';
import { useAuthStore } from '@/store/useAuthStore';

export const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Tell the API which organization is selected. Auth routes are not tied to one, and
// must keep working if the user has been removed from the selected organization.
apiClient.interceptors.request.use((config) => {
  const activeOrgId = useAuthStore.getState().user?.organizationId;
  if (activeOrgId && !config.url?.startsWith('/auth/')) {
    config.headers.set('x-tenant-id', activeOrgId);
  }
  return config;
});

// We can add interceptors here to handle global errors (like 401 for token expiry)
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Optional: Handle unauthorized access globally (e.g. redirect to login)
      if (typeof window !== 'undefined' && !['/login', '/register', '/onboarding', '/invite', '/forgot-password', '/reset-password', '/verify-email'].some(path => window.location.pathname.includes(path))) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);
