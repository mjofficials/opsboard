"use client"

import { AppForm } from "@/components/form/AppForm";
import { AppInput } from "@/components/form/inputs/AppInput";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { AuthCard } from "@/features/auth/components/AuthCard";
import { ResendVerification } from "@/features/auth/components/ResendVerification";
import { useAuth } from "@/features/auth/hooks/useAuth";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { z } from "zod";

const registerSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.email("Invalid email address").min(1, "Email is required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const { register, isLoading, error, clearAuthError } = useAuth();
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);

  useEffect(() => {
    clearAuthError();
  }, [clearAuthError]);

  const handleRegister = async (data: RegisterFormValues) => {
    const { data: result, error: registerError } = await register(data.name, data.email, data.password);

    if (registerError) return;
    if (result.emailVerificationRequired) {
      setUnconfirmedEmail(data.email);
    } else {
      router.push("/dashboard");
    }
  }

  if (unconfirmedEmail) {
    return (
      <AuthCard
        title="Check your email"
        description={
          <>
            We sent a link to <strong className="text-foreground">{unconfirmedEmail}</strong>. Open it to confirm your
            address, then sign in. The link expires in 24 hours. If you don&apos;t see it, check your spam folder.
          </>
        }
      >
        <CardFooter className="flex flex-col space-y-4">
          <ResendVerification email={unconfirmedEmail} />
          <Link href="/login" className="text-sm font-semibold text-primary hover:underline">Go to sign in</Link>
        </CardFooter>
      </AuthCard>
    );
  }

  return (
    <Card className="w-full shadow-glass">
      <CardHeader className="space-y-1">
        <CardTitle className="text-2xl font-bold tracking-tight text-center">Create an account</CardTitle>
        <CardDescription className="text-center">
          Enter your details below to create your account
        </CardDescription>
        {error && (
          <div className="p-3 mt-3 text-sm text-red-500 bg-red-100 rounded-md dark:bg-red-900/30 dark:text-red-400">
            {error}
          </div>
        )}
      </CardHeader>

      {/* SignUP Form */}
      <AppForm<RegisterFormValues>
        schema={registerSchema}
        onSubmit={handleRegister}
        defaultValues={{ name: "", email: "", password: "" }}
      >
        <CardContent className="space-y-4">
          <AppInput
            name="name"
            label="Full Name"
            type="text"
            placeholder="Enter your full name"
            disabled={isLoading}
          />
          <AppInput
            name="email"
            label="Email"
            type="email"
            placeholder="Enter your email"
            disabled={isLoading}
          />
          <AppInput
            name="password"
            label="Password"
            type="password"
            placeholder="Enter your password"
            disabled={isLoading}
          />
        </CardContent>

        <CardFooter className="flex flex-col space-y-4 mt-4">
          <Button type="submit" className="w-full text-md h-11" isLoading={isLoading}>
            Create account
          </Button>
          <p className="text-center text-sm">
            Our{" "}
            <Link href="/privacy" className="font-semibold text-primary hover:underline">privacy policy</Link>
            {" "}says what we store about you.
          </p>

          <div className="text-center text-sm">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-primary hover:underline">
              Sign in
            </Link>
          </div>
        </CardFooter>
      </AppForm>

    </Card>
  );
}
