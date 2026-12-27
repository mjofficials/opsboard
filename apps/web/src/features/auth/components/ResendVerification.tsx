"use client"

import { Button } from "@/components/ui/button";
import { authService } from "@/features/auth/services/authService";
import { getApiErrorMessage } from "@/lib/api/getApiErrorMessage";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

/** Asks for a new confirmation link. The API sends at most one a minute. */
export function ResendVerification({ email }: { email: string }) {
  const { mutate, isPending } = useMutation({
    mutationFn: () => authService.resendVerification(email),
    onSuccess: () => toast.success("Check your email", { description: "A new link can be sent once a minute." }),
    onError: (error) => toast.error("Could not send a new link", { description: getApiErrorMessage(error) }),
  });

  return (
    <Button type="button" variant="outline" className="w-full h-11" onClick={() => mutate()} disabled={isPending}>
      {isPending ? "Sending..." : "Send a new link"}
    </Button>
  );
}
