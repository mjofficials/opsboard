import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/store/useAuthStore';
import { billingService } from '../services/billingService';

export const useBilling = () => {
  const activeOrgId = useAuthStore((state) => state.user?.organizationId);

  return useQuery({
    queryKey: ['billing', activeOrgId],
    queryFn: billingService.getOverview,
    // Projects and members change on other pages, so refresh on every visit
    refetchOnMount: 'always',
  });
};
