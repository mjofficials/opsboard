"use client"

import { useMemo, useState } from "react"
import { toast } from "sonner"
import { ColumnDef } from "@tanstack/react-table"

import { useRouter } from "next/navigation"

import { NoProjectsIllustration } from "@/components/brand/illustrations"
import { AppTable } from "@/components/common/AppTable"
import { ALL, FilterSelect, SearchInput } from "@/components/common/ListFilters"
import { Loading } from "@/components/common/Loading"
import { Button } from "@/components/ui/button"
import { PROJECT_STATUS_OPTIONS } from "@/features/projects/enums"
import { useProjects } from "@/features/projects/hooks/useProjects"
import { Project } from "@/features/projects/types"
import { ProjectSheet, ProjectSheetMode } from "@/features/projects/components/ProjectSheet"
import { useAuth } from "@/features/auth/hooks/useAuth"
import { matchesSearch } from "@/lib/matchesSearch"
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
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState(ALL)

  const shownProjects = useMemo(() => (projects ?? []).filter((project) =>
    (status === ALL || project.status === status) &&
    matchesSearch(search, [project.name, project.description, project.assignee?.name])
  ), [projects, search, status])

  const columns: ColumnDef<Project>[] = [
    {
      accessorKey: "name",
      header: "Name",
      cell: ({ row }) => (
        <Button variant="link" className="h-auto cursor-pointer text-left max-lg:px-0 max-lg:whitespace-normal" onClick={() => router.push(`/projects/${row.original.id}`)}>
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
      meta: { className: "max-md:hidden" },
      accessorFn: (project) => project.assignee?.name ?? "Unassigned",
    },
    {
      accessorKey: "description",
      header: "Description",
      meta: { className: "max-lg:hidden" },
    },
    {
      accessorKey: "createdAt",
      header: "Created Date",
      meta: { className: "max-lg:hidden" },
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

      <div className="flex flex-wrap gap-3">
        <SearchInput label="Search projects" value={search} onChange={setSearch} className="w-full sm:w-72" />
        <FilterSelect
          label="Status"
          allLabel="All statuses"
          options={PROJECT_STATUS_OPTIONS}
          value={status}
          onChange={setStatus}
          className="w-40"
        />
      </div>

      {isLoading ? (
        <Loading />
      ) : (
        <AppTable
          columns={columns}
          data={shownProjects}
          empty={isError || projects?.length ? undefined : { illustration: <NoProjectsIllustration />, text: "No projects yet" }}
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
