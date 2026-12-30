"use client"

import { useRouter } from "next/navigation"
import { z } from "zod"

import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { AppForm } from "@/components/form/AppForm"
import { SubmitButton } from "@/components/form/SubmitButton"
import { AppInput } from "@/components/form/inputs/AppInput"
import { AppSelect } from "@/components/form/inputs/AppSelect"
import { TICKET_PRIORITIES, TICKET_STATUSES } from "../enums"
import { Assignee, UNASSIGNED, useAssigneeOptions } from "@/features/users/hooks/useAssigneeOptions"
import { toTitleCase } from "@/lib/utils"

export const ticketSchema = z.object({
    title: z.string().min(3, "Title must be at least 3 characters"),
    description: z.string(),
    status: z.enum(TICKET_STATUSES),
    priority: z.enum(TICKET_PRIORITIES),
    assigneeId: z.string(),
})

export type TicketFormValues = z.infer<typeof ticketSchema>

interface TicketFormProps {
    initialData?: TicketFormValues
    currentAssignee?: Assignee | null
    onSubmit: (data: TicketFormValues) => Promise<void>
    onCancel?: () => void
    title?: string
    description?: string
    submitText?: string
    isReadOnly?: boolean
}

export function TicketForm({
    initialData,
    currentAssignee,
    onSubmit,
    onCancel,
    title = "Ticket Details",
    description = "Enter the details for this ticket.",
    submitText = "Submit Ticket",
    isReadOnly = false
}: TicketFormProps) {
    const router = useRouter();
    const assigneeOptions = useAssigneeOptions(currentAssignee);

    const handleCancel = () => {
        if (onCancel) {
            onCancel()
        } else {
            router.back()
        }
    }

    return (
        <Card className="border-0 shadow-sm sm:border">
            <CardHeader>
                <CardTitle>{title}</CardTitle>
                <CardDescription>{description}</CardDescription>
            </CardHeader>

            <AppForm<TicketFormValues>
                schema={ticketSchema}
                onSubmit={onSubmit}
                defaultValues={initialData || {
                    title: "",
                    description: "",
                    status: "OPEN",
                    priority: "MEDIUM",
                    assigneeId: UNASSIGNED,
                }}
            >
                <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <AppInput
                            name="title"
                            label="Ticket Title"
                            placeholder="Enter ticket title"
                            disabled={isReadOnly}
                            required
                        />


                        <AppSelect
                            name="status"
                            label="Status"
                            options={TICKET_STATUSES.map((status) => ({
                                value: status,
                                label: toTitleCase(status),
                            }))}
                            placeholder="Select Status"
                            disabled={isReadOnly}
                            required
                        />

                        <AppSelect
                            name="priority"
                            label="Priority Level"
                            options={TICKET_PRIORITIES.map((priority) => ({
                                value: priority,
                                label: toTitleCase(priority),
                            }))}
                            placeholder="Select Priority"
                            disabled={isReadOnly}
                            required
                        />

                        <AppSelect
                            name="assigneeId"
                            label="Assignee"
                            options={assigneeOptions}
                            placeholder="Select Assignee"
                            disabled={isReadOnly}
                        />

                        <AppInput
                            type="textarea"
                            name="description"
                            label="Detailed Description"
                            placeholder="Please describe the issue in detail..."
                            disabled={isReadOnly}
                            className="sm:col-span-2"
                        />
                    </div>
                </CardContent>
                <CardFooter className="flex justify-end mt-5">
                    {isReadOnly && (
                        <Button type="button" variant="outline" className="mr-4 max-lg:hidden" onClick={() => { router.push("/projects") }}>
                            Back
                        </Button>
                    )}
                    {!isReadOnly && (
                        <Button type="button" variant="outline" className="mr-4" onClick={handleCancel}>
                            Cancel
                        </Button>
                    )}
                    {!isReadOnly && (
                        <SubmitButton>
                            {submitText}
                        </SubmitButton>
                    )}
                </CardFooter>
            </AppForm>
        </Card>
    )
}
