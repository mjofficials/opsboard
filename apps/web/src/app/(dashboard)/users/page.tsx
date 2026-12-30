"use client"

import { useState } from "react"
import { AppTable } from "@/components/common/AppTable";
import { Loading } from "@/components/common/Loading";
import { Button } from "@/components/ui/button";
import { useUsers } from "@/features/users/hooks/useUsers";
import { ColumnDef } from "@tanstack/react-table"
import { User } from "@/features/users/types";
import { toast } from "sonner";
import { UserSheet, UserSheetMode } from "@/features/users/components/UserSheet";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { formatDate } from "@/lib/utils";

interface SheetState {
  open: boolean
  mode: UserSheetMode
  userId?: string
}

const CLOSED: SheetState = { open: false, mode: "view" }

export default function UsersPage() {
  const { user } = useAuth()
  const { users, isLoading, isError, error, removeUser } = useUsers()

  const isAdminOrOwner = user?.role === 'ADMIN' || user?.role === 'OWNER'
  // Same rules as the API: only owners manage owners, and nobody removes themselves
  const canManage = (row: User) => user?.role === 'OWNER' || row.role !== 'OWNER'

  const [sheet, setSheet] = useState<SheetState>(CLOSED)

  const columns: ColumnDef<User>[] = [
    {
      accessorKey: "name",
      header: "Name",
      cell: ({ row }) => (
        <Button variant="link" className="h-auto cursor-pointer text-left max-lg:px-0 max-lg:whitespace-normal" onClick={() => openSheet("view", row.original.id as string)}>
          {row.getValue("name")}
        </Button>
      ),
    },
    {
      accessorKey: "email",
      header: "Email",
      meta: { className: "max-lg:hidden" },
    },
    {
      accessorKey: "role",
      header: "Role",
    },
    {
      accessorKey: "status",
      header: "Status",
      meta: { className: "max-md:hidden" },
      cell: ({ row }) => (
        <span className="capitalize px-2 py-1 rounded border text-xs bg-muted">
          {row.getValue("status")}
        </span>
      ),
    },
    {
      accessorKey: "createdAt",
      header: "Created Date",
      meta: { className: "max-lg:hidden" },
      cell: ({ row }) => formatDate(row.original.createdAt),
    }
  ];

  const openSheet = (mode: UserSheetMode, userId?: string) =>
    setSheet({ open: true, mode, userId })

  const handleDelete = async (id: string) => {
    const { error } = await removeUser(id)
    if (!error) {
      toast.success("User removed from organization")
    } else {
      toast.error("Failed to remove user", { description: error })
    }
  }

  if (isError) {
    toast.error("Failed to load users", {
      description: error
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Users</h1>
      </div>

      {isLoading ? (
        <Loading />
      ) : (
        <AppTable
          columns={columns}
          data={users || []}
          handleView={(row) => openSheet("view", row.id)}
          handleEdit={isAdminOrOwner ? (row) => openSheet("edit", row.id) : undefined}
          handleDelete={isAdminOrOwner ? (row) => handleDelete(row.id) : undefined}
          canEdit={canManage}
          canDelete={(row) => canManage(row) && row.id !== user?.id}
        />
      )}

      {/* User Sheet */}
      <UserSheet
        open={sheet.open}
        mode={sheet.mode}
        userId={sheet.userId}
        onOpenChange={(open) => {
          if (!open) setSheet(CLOSED)
          else setSheet((s) => ({ ...s, open: true }))
        }}
      />
    </div>
  );
}
