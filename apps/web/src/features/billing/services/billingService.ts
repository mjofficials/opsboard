import { apiClient } from '@/lib/api/apiClient';
import { BillingOverview } from '../types';

export const billingService = {
  async getOverview() {
    const { data } = await apiClient.get<BillingOverview>('/billing');
    return data;
  },

  async startCheckout() {
    const { data } = await apiClient.post<{ keyId: string; subscriptionId: string }>('/billing/checkout');
    return data;
  },

  async confirmPayment(payment: { paymentId: string; signature: string }) {
    await apiClient.post('/billing/confirm', payment);
  },

  async cancelSubscription() {
    await apiClient.post('/billing/cancel');
  },
};
