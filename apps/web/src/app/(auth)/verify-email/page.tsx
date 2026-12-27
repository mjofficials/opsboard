"use client"

import { Button } from "@/components/ui/button";
import { CardFooter } from "@/components/ui/card";
import { AuthCard } from "@/features/auth/components/AuthCard";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { authService } from "@/features/auth/services/authService";
import { getApiErrorMessage } from "@/lib/api/getApiErrorMessage";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function VerifyEmailContent() {
  useAuth(); // checks the session, which is what closes the loading screen
  const token = useSearchParams().get("token");
  const { mutate, isPending, error, isSuccess } = useMutation({
    mutationFn: () => authService.verifyEmail(token!),
  });

  if (!token || isSuccess) {
    return (
      <AuthCard
        title={isSuccess ? "Email confirmed" : "Confirm your email"}
        description={
          isSuccess
            ? "Your account is ready. Sign in to continue."
            : "This link is incomplete. Sign in to get a new one."
        }
      >
        <CardFooter>
          <Button asChild className="w-full h-11">
            <Link href="/login">Sign in</Link>
          </Button>
        </CardFooter>
      </AuthCard>
    );
  }

  // Needs a click, because some mail programs open links by themselves to scan them
  return (
    <AuthCard
      title="Confirm your email"
      description="Confirm that this is your email address to finish setting up your account."
      error={error && getApiErrorMessage(error)}
    >
      <CardFooter className="flex flex-col space-y-4">
        <Button className="w-full h-11" onClick={() => mutate()} disabled={isPending}>
          {isPending ? "Confirming..." : "Confirm my email"}
        </Button>
        <Link href="/login" className="text-sm font-semibold text-primary hover:underline">Back to sign in</Link>
      </CardFooter>
    </AuthCard>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyEmailContent />
    </Suspense>
  );
}
