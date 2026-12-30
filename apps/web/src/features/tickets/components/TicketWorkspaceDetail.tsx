"use client"

import { useState, useEffect } from "react"
import { useTicket, useTicketActions } from "@/features/tickets/hooks/useTickets"
import { useAuth } from "@/features/auth/hooks/useAuth"
import { TicketForm, TicketFormValues } from "@/features/tickets/components/TicketForm"
import { toAssigneeId, UNASSIGNED } from "@/features/users/hooks/useAssigneeOptions"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import { Edit2, Trash2, X } from "lucide-react"
import { TicketCommentsSection } from "@/features/tickets-comments/components/TicketCommentsSection"
import { ConfirmDialog } from "@/components/common/ConfirmDialog"
import { Loading } from "@/components/common/Loading"

interface TicketWorkspaceDetailProps {
  ticketId: string
}

export function TicketWorkspaceDetail({ ticketId }: TicketWorkspaceDetailProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const { data: ticket, isLoading } = useTicket(ticketId)
  const { editTicket, removeTicket } = useTicketActions()
  const { user } = useAuth()
  
  const isViewer = user?.role === 'VIEWER'
  const isAdminOrOwner = user?.role === 'ADMIN' || user?.role === 'OWNER'

  // Reset editing state when a new ticket is selected
  useEffect(() => {
    // Avoid synchronous setState in effect warning
    const timer = setTimeout(() => setIsEditing(false), 0)
    return () => clearTimeout(timer)
  }, [ticketId])

  if (isLoading) {
    return <Loading text="Loading ticket..." />
  }

  if (!ticket) {
    return <div className="p-8 text-center text-muted-foreground">Ticket not found.</div>
  }

  const initialData: TicketFormValues = {
    title: ticket.title,
    status: ticket.status,
    priority: ticket.priority,
    description: ticket.description,
    assigneeId: ticket.assigneeId ?? UNASSIGNED,
  }

  const handleEdit = async (data: TicketFormValues) => {
    const { error } = await editTicket(ticketId, { ...data, assigneeId: toAssigneeId(data.assigneeId) })
    if (!error) {
      toast.success("Ticket updated successfully")
      setIsEditing(false)
    } else {
      toast.error("Failed to update ticket", { description: error })
    }
  }

  const handleDelete = async (ticketId: string) => {
    const { error } = await removeTicket(ticketId)
    if (!error) {
      toast.success("Ticket deleted successfully")
    } else {
      toast.error("Failed to delete ticket", { description: error })
    }
  }

  return (
    <>
      <div className="flex flex-col h-full overflow-y-auto">
        {/* Top action bar */}
        <div className="flex flex-wrap justify-between items-center gap-3 p-4 lg:flex-nowrap border-b shrink-0 bg-muted/10">
          <h2 className="min-w-0 text-lg font-semibold tracking-tight wrap-anywhere">
            {isEditing ? "Edit Ticket" : ticket.title}
          </h2>
          <div className="shrink-0">
            {!isViewer && (
              !isEditing ? (
                <Button size="sm" onClick={() => setIsEditing(true)}>
                  <Edit2 className="h-4 w-4 mr-2" />
                  Edit Ticket
                </Button>
              ) : (
                <Button size="sm" variant="outline" onClick={() => setIsEditing(false)}>
                  <X className="h-4 w-4 mr-2" />
                  Cancel Editing
                </Button>
              )
            )}

            {!isEditing && isAdminOrOwner && (
              <Button size="sm" variant="destructive" className="ml-2" onClick={() => setIsDeleteDialogOpen(true)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        <div className="p-4 flex-1">
          <TicketForm
            key={`${ticketId}-${isEditing}`}
            initialData={initialData}
            currentAssignee={ticket.assignee}
            onSubmit={handleEdit}
            onCancel={() => setIsEditing(false)}
            title=""
            description=""
            submitText="Save Changes"
            isReadOnly={!isEditing}
          />

          <div className="mt-8">
            <TicketCommentsSection ticketId={ticketId} />
          </div>
        </div>
      </div>

      {/* Delete Dialog */}
      <ConfirmDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        title="Are you sure you want to delete this ticket?"
        onConfirm={() => handleDelete(ticketId)}
      />
    </>
  )
}
