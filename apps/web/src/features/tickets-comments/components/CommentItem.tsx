"use client"

import { useState } from "react"
import { Pencil, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/common/ConfirmDialog"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { formatDateTime } from "@/lib/utils"
import type { TicketComment } from "../types"

interface CommentItemProps {
  comment: TicketComment
  canEdit: boolean
  canDelete: boolean
  onEdit: (text: string) => Promise<{ error: string | null }>
  onDelete: () => Promise<{ error: string | null }>
}

export function CommentItem({ comment, canEdit, canDelete, onEdit, onDelete }: CommentItemProps) {
  const [draft, setDraft] = useState<string | null>(null) // null when not editing
  const [isSaving, setIsSaving] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)

  const handleSave = async () => {
    setIsSaving(true)
    const { error } = await onEdit(draft!.trim())
    setIsSaving(false)
    if (error) {
      toast.error("Failed to update comment", { description: error })
    } else {
      setDraft(null)
      toast.success("Comment updated")
    }
  }

  const handleDelete = async () => {
    const { error } = await onDelete()
    if (error) {
      toast.error("Failed to delete comment", { description: error })
    } else {
      toast.success("Comment deleted")
    }
  }

  return (
    <div className="flex gap-3">
      <Avatar className="h-8 w-8">
        <AvatarFallback className="text-xs">
          {comment.user?.name?.split(" ").map((n) => n[0]).join("").toUpperCase()}
        </AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium">{comment.user?.name}</span>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            {formatDateTime(comment.createdAt)}
            {canEdit && draft === null && (
              <Button variant="ghost" size="icon-xs" aria-label="Edit comment" onClick={() => setDraft(comment.comment)}>
                <Pencil />
              </Button>
            )}
            {canDelete && draft === null && (
              <Button variant="ghost" size="icon-xs" aria-label="Delete comment" onClick={() => setIsDeleteOpen(true)}>
                <Trash2 />
              </Button>
            )}
          </div>
        </div>
        {draft === null ? (
          <div className="text-sm text-foreground bg-muted/30 p-3 rounded-md border whitespace-pre-wrap break-words">
            {comment.comment}
          </div>
        ) : (
          <div className="space-y-2">
            <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} disabled={isSaving} autoFocus />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="outline" onClick={() => setDraft(null)} disabled={isSaving}>Cancel</Button>
              <Button size="sm" onClick={handleSave} disabled={!draft.trim()} isLoading={isSaving}>Save</Button>
            </div>
          </div>
        )}
      </div>
      <ConfirmDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        title="Are you sure you want to delete this comment?"
        onConfirm={handleDelete}
      />
    </div>
  )
}
