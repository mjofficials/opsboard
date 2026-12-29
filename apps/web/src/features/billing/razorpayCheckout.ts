const SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';

interface RazorpayPayment {
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayOptions {
  key: string;
  subscription_id: string;
  name: string;
  description: string;
  prefill: { name?: string; email?: string };
  handler: (payment: RazorpayPayment) => void;
  modal: { ondismiss: () => void };
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => { open: () => void };
  }
}

/** Loaded only when someone pays, so other pages don't depend on Razorpay. */
function loadScript() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove(); // so that trying again loads it again
      reject(new Error('Could not open the payment window. Check your connection or ad blocker.'));
    };
    document.head.append(script);
  });
}

/** Opens Razorpay's payment window. Returns null if it was closed without paying. */
export async function openRazorpayCheckout(
  { keyId, subscriptionId }: { keyId: string; subscriptionId: string },
  prefill: RazorpayOptions['prefill'],
) {
  await loadScript();
  return new Promise<{ paymentId: string; signature: string } | null>((resolve) => {
    new window.Razorpay!({
      key: keyId,
      subscription_id: subscriptionId,
      name: 'Opsboard',
      description: 'Pro plan, billed monthly',
      prefill,
      handler: (payment) => resolve({ paymentId: payment.razorpay_payment_id, signature: payment.razorpay_signature }),
      modal: { ondismiss: () => resolve(null) },
    }).open();
  });
}
