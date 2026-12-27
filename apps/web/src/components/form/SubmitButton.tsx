"use client"

import * as React from "react"
import { useFormState } from "react-hook-form"

import { Button } from "@/components/ui/button"

/** Submit button for AppForm. Shows a spinner until the form's onSubmit has finished. */
export function SubmitButton({ isLoading, ...props }: Omit<React.ComponentProps<typeof Button>, "type" | "asChild">) {
  const { isSubmitting } = useFormState()
  return <Button type="submit" isLoading={isSubmitting || isLoading} {...props} />
}
