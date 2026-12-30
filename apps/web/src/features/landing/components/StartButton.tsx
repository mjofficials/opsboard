"use client"

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/store/useAuthStore";

/**
 * Leads to the dashboard, or to signing up. Uses the person remembered from the last visit
 * instead of asking the API, so it is there at once. The dashboard checks who is signed in.
 */
export function StartButton({ children, ...props }: React.ComponentProps<typeof Button>) {
  const isSignedIn = useAuthStore((state) => !!state.user);
  return (
    <Button asChild {...props}>
      {isSignedIn ? <Link href="/dashboard">Open dashboard</Link> : <Link href="/register">{children}</Link>}
    </Button>
  );
}

/** Only for people who are not signed in. */
export function SignInButton() {
  const isSignedIn = useAuthStore((state) => !!state.user);
  if (isSignedIn) return null;
  return <Button asChild variant="ghost"><Link href="/login">Sign in</Link></Button>;
}
