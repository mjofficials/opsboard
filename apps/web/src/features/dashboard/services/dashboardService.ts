import { apiClient } from '@/lib/api/apiClient';
import { DashboardSummary } from '../types';

export const dashboardService = {
  async getSummary() {
    const { data } = await apiClient.get<DashboardSummary>('/dashboard');
    return data;
  },
};
