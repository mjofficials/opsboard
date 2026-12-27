"use client"

import { AppForm } from "@/components/form/AppForm";
import { AppInput } from "@/components/form/inputs/AppInput";
import { Button } from "@/components/ui/button";
import { CardContent, CardFooter } from "@/components/ui/card";
import { AuthCard } from "@/features/auth/components/AuthCard";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { authService } from "@/features/auth/services/authService";
import { getApiErrorMessage } from "@/lib/api/getApiErrorMessage";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";

const resetPasswordSchema = z
  .object({
    password: z.string().min(6, "Password must be at least 6 characters"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

function ResetPasswordContent() {
  useAuth(); // checks the session, which is what closes the loading screen
  const token = useSearchParams().get("token");
  const { mutate, isPending, error, isSuccess } = useMutation({
    mutationFn: (password: string) => authService.resetPassword(token!, password),
  });

  if (!token) {
    return (
      <AuthCard title="Set a new password" description="This link is incomplete. Please request a new one.">
        <CardFooter>
          <Button asChild className="w-full h-11">
            <Link href="/forgot-password">Request a new link</Link>
          </Button>
        </CardFooter>
      </AuthCard>
    );
  }

  if (isSuccess) {
    return (
      <AuthCard
        title="Password changed"
        description="You have been signed out on all devices. Sign in with your new password to continue."
      >
        <CardFooter>
          <Button asChild className="w-full h-11">
            <Link href="/login">Sign in</Link>
          </Button>
        </CardFooter>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Set a new password"
      description="You will be signed out on all devices."
      error={error && getApiErrorMessage(error)}
    >
      <AppForm<ResetPasswordValues>
        schema={resetPasswordSchema}
        onSubmit={(data) => mutate(data.password)}
        defaultValues={{ password: "", confirmPassword: "" }}
      >
        <CardContent className="space-y-4">
          <AppInput name="password" label="New password" type="password" autoComplete="new-password" disabled={isPending} />
          <AppInput name="confirmPassword" label="Repeat new password" type="password" autoComplete="new-password" disabled={isPending} />
        </CardContent>
        <CardFooter className="mt-4 flex flex-col space-y-4">
          <Button type="submit" className="w-full h-11" disabled={isPending}>
            {isPending ? "Saving..." : "Change password"}
          </Button>
          <Link href="/forgot-password" className="text-sm font-semibold text-primary hover:underline">Request a new link</Link>
        </CardFooter>
      </AppForm>
    </AuthCard>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordContent />
    </Suspense>
  );
}
