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
import { z } from "zod";

const forgotPasswordSchema = z.object({
  email: z.email("Invalid email address"),
});

type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordPage() {
  useAuth(); // checks the session, which is what closes the loading screen
  const { mutate, isPending, error, isSuccess, variables: email } = useMutation({
    mutationFn: authService.forgotPassword,
  });

  if (isSuccess) {
    return (
      <AuthCard
        title="Check your email"
        description={
          <>
            If an account exists for <strong className="text-foreground">{email}</strong>, we sent it a link to set a new
            password. The link expires in one hour. If you don&apos;t see it, check your spam folder.
          </>
        }
      >
        <CardFooter>
          <Button asChild variant="outline" className="w-full h-11">
            <Link href="/login">Back to sign in</Link>
          </Button>
        </CardFooter>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Forgot your password?"
      description="Enter your email and we'll send you a link to set a new one."
      error={error && getApiErrorMessage(error)}
    >
      <AppForm<ForgotPasswordValues>
        schema={forgotPasswordSchema}
        onSubmit={(data) => mutate(data.email)}
        defaultValues={{ email: "" }}
      >
        <CardContent>
          <AppInput name="email" label="Email" type="email" placeholder="Enter your email" disabled={isPending} />
        </CardContent>
        <CardFooter className="mt-4 flex flex-col space-y-4">
          <Button type="submit" className="w-full h-11" disabled={isPending}>
            {isPending ? "Sending..." : "Send reset link"}
          </Button>
          <Link href="/login" className="text-sm font-semibold text-primary hover:underline">Back to sign in</Link>
        </CardFooter>
      </AppForm>
    </AuthCard>
  );
}
