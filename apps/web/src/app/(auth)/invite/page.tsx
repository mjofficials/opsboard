"use client"

import { AppForm } from "@/components/form/AppForm";
import { AppInput } from "@/components/form/inputs/AppInput";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { teamService } from "@/features/teams/services/teamService";
import { getApiErrorMessage } from "@/lib/api/getApiErrorMessage";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { z } from "zod";
import { useState, Suspense } from "react";

const loginSchema = z.object({
  password: z.string().min(1, "Password is required"),
});

const registerSchema = z.object({
  name: z.string().min(1, "Name is required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

type LoginFormValues = z.infer<typeof loginSchema>;
type RegisterFormValues = z.infer<typeof registerSchema>;

/** Auth calls return the API's error body, whose message can be a list. */
function getAuthErrorMessage(error: unknown) {
  const message = (error as { message?: string | string[] }).message;
  return Array.isArray(message) ? message.join(", ") : message || "Something went wrong. Please try again.";
}

function InviteCard({ description, error, children }: {
  description: React.ReactNode;
  error?: string | null;
  children?: React.ReactNode;
}) {
  return (
    <Card className="w-full border-0 shadow-xl dark:border-zinc-800 sm:border">
      <CardHeader className="space-y-1">
        <CardTitle className="text-2xl font-bold tracking-tight text-center">Accept Invitation</CardTitle>
        <CardDescription className="text-center">{description}</CardDescription>
        {error && (
          <div className="p-3 mt-3 text-sm text-red-500 bg-red-100 rounded-md dark:bg-red-900/30 dark:text-red-400">
            {error}
          </div>
        )}
      </CardHeader>
      {children}
    </Card>
  );
}

function InviteLoading() {
  return <div className="p-10 text-center animate-pulse">Loading invitation...</div>;
}

function InviteContent() {
  const token = useSearchParams().get("token");
  const { user, isInitialized, login, register, logout } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: invite, error: inviteError } = useQuery({
    queryKey: ["invite", token],
    queryFn: () => teamService.getInvite(token!),
    enabled: !!token && isInitialized,
    retry: false,
  });

  if (!token || (inviteError && !invite)) {
    return (
      <InviteCard
        description="This invitation can't be opened."
        error={token ? getApiErrorMessage(inviteError) : "No invitation token found in URL."}
      >
        <CardFooter>
          <Button asChild variant="outline" className="w-full h-11">
            <Link href={user ? "/dashboard" : "/login"}>{user ? "Go to dashboard" : "Go to login"}</Link>
          </Button>
        </CardFooter>
      </InviteCard>
    );
  }

  if (!isInitialized || !invite) return <InviteLoading />;

  const accept = async () => {
    setIsSubmitting(true);
    setError(null);
    try {
      const { organizationId } = await teamService.acceptInviteByToken(token);
      // Open the new organization, with a full reload to pick up the new membership
      localStorage.setItem("activeOrgId", organizationId);
      window.location.href = "/dashboard";
    } catch (err: unknown) {
      setError(getApiErrorMessage(err));
      setIsSubmitting(false);
    }
  };

  // If accepting fails after this, the person is logged in and gets the Accept button to retry
  const authenticateAndAccept = async (authenticate: () => Promise<{ error?: unknown }>) => {
    setIsSubmitting(true);
    setError(null);
    const { error: authError } = await authenticate();
    if (authError) {
      setError(getAuthErrorMessage(authError));
      setIsSubmitting(false);
      return;
    }
    await accept();
  };

  const organization = <strong className="text-foreground">{invite.organizationName}</strong>;
  const email = <strong className="text-foreground">{invite.email}</strong>;

  if (user && user.email.toLowerCase() !== invite.email.toLowerCase()) {
    return (
      <InviteCard
        description={<>This invitation to {organization} is for {email}, but you are logged in as {user.email}.</>}
        error={error}
      >
        <CardFooter>
          <Button className="w-full h-11" onClick={() => logout()}>Log out to continue</Button>
        </CardFooter>
      </InviteCard>
    );
  }

  if (user) {
    return (
      <InviteCard description={<>Join {organization} as {email}.</>} error={error}>
        <CardFooter>
          <Button className="w-full h-11" onClick={accept} disabled={isSubmitting}>
            {isSubmitting ? "Joining..." : "Accept invitation"}
          </Button>
        </CardFooter>
      </InviteCard>
    );
  }

  if (invite.hasAccount) {
    return (
      <InviteCard description={<>Log in as {email} to join {organization}.</>} error={error}>
        <AppForm<LoginFormValues>
          schema={loginSchema}
          onSubmit={(data) => authenticateAndAccept(() => login(invite.email, data.password))}
          defaultValues={{ password: "" }}
        >
          <CardContent>
            <AppInput name="password" label="Password" type="password" placeholder="Enter your password" disabled={isSubmitting} />
          </CardContent>
          <CardFooter className="mt-4">
            <Button type="submit" className="w-full h-11" disabled={isSubmitting}>
              {isSubmitting ? "Joining..." : "Log in & Join"}
            </Button>
          </CardFooter>
        </AppForm>
      </InviteCard>
    );
  }

  return (
    <InviteCard description={<>Create an account for {email} to join {organization}.</>} error={error}>
      <AppForm<RegisterFormValues>
        schema={registerSchema}
        onSubmit={(data) => authenticateAndAccept(() => register(data.name, invite.email, data.password, token))}
        defaultValues={{ name: "", password: "" }}
      >
        <CardContent className="space-y-4">
          <AppInput name="name" label="Full Name" type="text" placeholder="Enter your full name" disabled={isSubmitting} />
          <AppInput name="password" label="Password" type="password" placeholder="Choose a password" disabled={isSubmitting} />
        </CardContent>
        <CardFooter className="mt-4">
          <Button type="submit" className="w-full h-11" disabled={isSubmitting}>
            {isSubmitting ? "Joining..." : "Create Account & Join"}
          </Button>
        </CardFooter>
      </AppForm>
    </InviteCard>
  );
}

export default function InvitePage() {
  return (
    <Suspense fallback={<InviteLoading />}>
      <InviteContent />
    </Suspense>
  );
}
