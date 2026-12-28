"use client"

import { useState } from "react"
import { toast } from "sonner"
import { ColumnDef } from "@tanstack/react-table"

import { useRouter } from "next/navigation"

import { NoProjectsIllustration } from "@/components/brand/illustrations"
import { AppTable } from "@/components/common/AppTable"
import { Loading } from "@/components/common/Loading"
import { Button } from "@/components/ui/button"
import { useProjects } from "@/features/projects/hooks/useProjects"
import { Project } from "@/features/projects/types"
import { ProjectSheet, ProjectSheetMode } from "@/features/projects/components/ProjectSheet"
import { useAuth } from "@/features/auth/hooks/useAuth"
import { formatDate } from "@/lib/utils"

interface SheetState {
  open: boolean
  mode: ProjectSheetMode
  projectId?: string
}

const CLOSED: SheetState = { open: false, mode: "create" }

export default function ProjectsPage() {
  const router = useRouter()
  const { user } = useAuth()
  const { projects, isLoading, isError, error, removeProject } = useProjects()

  const isAdminOrOwner = user?.role === 'ADMIN' || user?.role === 'OWNER'

  const [sheet, setSheet] = useState<SheetState>(CLOSED)

  const columns: ColumnDef<Project>[] = [
    {
      accessorKey: "name",
      header: "Name",
      cell: ({ row }) => (
        <Button variant="link" className="cursor-pointer" onClick={() => router.push(`/projects/${row.original.id}`)}>
          {row.getValue("name")}
        </Button>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => (
        <span className="capitalize px-2 py-1 rounded border text-xs bg-muted">
          {row.getValue("status")}
        </span>
      ),
    },
    {
      id: "assignee",
      header: "Assignee",
      accessorFn: (project) => project.assignee?.name ?? "Unassigned",
    },
    {
      accessorKey: "description",
      header: "Description",
    },
    {
      accessorKey: "createdAt",
      header: "Created Date",
      cell: ({ row }) => formatDate(row.original.createdAt),
    },
  ]

  const openSheet = (mode: ProjectSheetMode, projectId?: string) =>
    setSheet({ open: true, mode, projectId })

  const handleDelete = async (id: string) => {
    const { error } = await removeProject(id)
    if (!error) {
      toast.success("Project deleted successfully")
    } else {
      toast.error("Failed to delete project")
    }
  }

  if (isError) {
    toast.error("Failed to load projects", { description: error })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Projects</h1>
        {isAdminOrOwner && (
          <Button onClick={() => openSheet("create")}>Create Project</Button>
        )}
      </div>

      {isLoading ? (
        <Loading />
      ) : (
        <AppTable
          columns={columns}
          data={projects || []}
          empty={isError ? undefined : { illustration: <NoProjectsIllustration />, text: "No projects yet" }}
          handleView={(row) => router.push(`/projects/${row.id}`)}
          handleEdit={isAdminOrOwner ? (row) => openSheet("edit", row.id) : undefined}
          handleDelete={isAdminOrOwner ? (row) => handleDelete(row.id) : undefined}
        />
      )}

      {/* Project Sheet */}
      <ProjectSheet
        open={sheet.open}
        mode={sheet.mode}
        projectId={sheet.projectId}
        onOpenChange={(open) => {
          if (!open) setSheet(CLOSED)
          else setSheet((s) => ({ ...s, open: true }))
        }}
      />
    </div>
  )
}
