import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api/getApiErrorMessage';
import { useAuthStore } from '@/store/useAuthStore';
import { openRazorpayCheckout } from '../razorpayCheckout';
import { billingService } from '../services/billingService';

export const useSubscriptionActions = () => {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const reload = () => queryClient.invalidateQueries({ queryKey: ['billing'] });

  const upgrade = useMutation({
    mutationFn: async () => {
      const checkout = await billingService.startCheckout();
      const payment = await openRazorpayCheckout(checkout, { name: user?.name, email: user?.email });
      if (payment) await billingService.confirmPayment(payment);
      return !!payment;
    },
    onSuccess: (isPaid) => {
      if (isPaid) toast.success('You are now on the Pro plan');
    },
    onError: (error) => toast.error('Could not upgrade', { description: getApiErrorMessage(error) }),
    onSettled: reload,
  });

  const cancel = useMutation({
    mutationFn: billingService.cancelSubscription,
    onSuccess: () => toast.success('Subscription cancelled'),
    onError: (error) => toast.error('Could not cancel', { description: getApiErrorMessage(error) }),
    onSettled: reload,
  });

  return { upgrade, cancel };
};
