'use client';

import { useState } from 'react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDate } from '@/lib/utils';
import { useSubscriptionActions } from '../hooks/useSubscriptionActions';
import { BillingOverview } from '../types';

function describeSubscription({ status, currentPeriodEnd, cancelAtPeriodEnd }: NonNullable<BillingOverview['subscription']>) {
  if (status === 'pending') return 'The last payment failed. Razorpay will try again, and has emailed you a link to change your card.';
  if (!currentPeriodEnd) return 'Your payment is being processed.';
  const date = formatDate(currentPeriodEnd);
  return cancelAtPeriodEnd ? `Cancelled. Pro stays available until ${date}.` : `Renews on ${date}.`;
}

export function SubscriptionCard({ billing, isOwner }: { billing: BillingOverview; isOwner: boolean }) {
  const { upgrade, cancel } = useSubscriptionActions();
  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const { plan, proPrice, subscription, testMode } = billing;

  // Pro without a subscription was given by hand, so there is nothing to manage
  if (plan === 'PRO' && subscription) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pro subscription</CardTitle>
          <CardDescription>{describeSubscription(subscription)}</CardDescription>
        </CardHeader>
        {isOwner && !subscription.cancelAtPeriodEnd && (
          <CardContent>
            <Button variant="outline" onClick={() => setIsCancelOpen(true)}>Cancel subscription</Button>
            <AlertDialog open={isCancelOpen} onOpenChange={(open) => !cancel.isPending && setIsCancelOpen(open)}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Cancel the Pro subscription?</AlertDialogTitle>
                  <AlertDialogDescription>
                    You keep Pro until the end of the month you paid for. After that, all your projects and members stay,
                    but you cannot add more than the Free plan allows.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel disabled={cancel.isPending}>Keep Pro</AlertDialogCancel>
                  <Button
                    variant="destructive"
                    isLoading={cancel.isPending}
                    onClick={() => cancel.mutate(undefined, { onSettled: () => setIsCancelOpen(false) })}
                  >
                    Cancel subscription
                  </Button>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </CardContent>
        )}
      </Card>
    );
  }

  if (plan !== 'FREE' || !proPrice || !isOwner) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Upgrade to Pro</CardTitle>
        <CardDescription>
          Billed monthly through Razorpay. You can cancel at any time.
          {testMode && ' This is a demo, so no real money is charged. Pay with the test card 4718 6091 0820 4366, any future date, any CVV, and any 6 digits as the OTP.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button isLoading={upgrade.isPending} onClick={() => upgrade.mutate()}>Upgrade to Pro</Button>
      </CardContent>
    </Card>
  );
}
