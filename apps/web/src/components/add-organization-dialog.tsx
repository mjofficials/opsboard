"use client"

import { useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { z } from "zod"

import { AppForm } from "@/components/form/AppForm"
import { AppInput } from "@/components/form/inputs/AppInput"
import { SubmitButton } from "@/components/form/SubmitButton"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useAuth } from "@/features/auth/hooks/useAuth"

const organizationSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
})

type OrganizationFormValues = z.infer<typeof organizationSchema>

interface AddOrganizationDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AddOrganizationDialog({ open, onOpenChange }: AddOrganizationDialogProps) {
  const { createOrganization } = useAuth()
  const queryClient = useQueryClient()
  const router = useRouter()

  const handleSubmit = async ({ name }: OrganizationFormValues) => {
    const { error } = await createOrganization(name)
    if (error) {
      toast.error("Failed to create organization", { description: error.message })
      return
    }
    toast.success(`You are now in ${name}`)
    onOpenChange(false)
    router.push("/dashboard")
    queryClient.resetQueries() // drop the previous organization's data
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Add organization</DialogTitle>
          <DialogDescription>You will be its owner. Your other organizations stay as they are.</DialogDescription>
        </DialogHeader>
        <AppForm<OrganizationFormValues> schema={organizationSchema} onSubmit={handleSubmit} defaultValues={{ name: "" }}>
          <AppInput name="name" label="Name" placeholder="E.g. Acme Corp" />
          <DialogFooter className="mt-5">
            <DialogClose asChild>
              <Button type="button" variant="outline">Cancel</Button>
            </DialogClose>
            <SubmitButton>Create</SubmitButton>
          </DialogFooter>
        </AppForm>
      </DialogContent>
    </Dialog>
  )
}
