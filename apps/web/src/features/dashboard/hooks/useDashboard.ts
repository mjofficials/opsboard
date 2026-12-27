import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/store/useAuthStore';
import { dashboardService } from '../services/dashboardService';

export const useDashboard = () => {
  const userId = useAuthStore((state) => state.user?.id);
  const activeOrgId = useAuthStore((state) => state.user?.organizationId);

  return useQuery({
    queryKey: ['dashboard', activeOrgId, userId],
    queryFn: dashboardService.getSummary,
    // Tickets and projects change on other pages, so refresh on every visit
    refetchOnMount: 'always',
  });
};
