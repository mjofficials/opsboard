"use client"

import { useState } from "react"
import { CircleDot, Flame, Folder, UserCheck } from "lucide-react"

import { NoProjectsIllustration } from "@/components/brand/illustrations"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/features/auth/hooks/useAuth"
import { BarList } from "@/features/dashboard/components/BarList"
import { StatCard } from "@/features/dashboard/components/StatCard"
import { TicketList } from "@/features/dashboard/components/TicketList"
import { useDashboard } from "@/features/dashboard/hooks/useDashboard"
import type { DashboardSummary } from "@/features/dashboard/types"
import { ProjectSheet } from "@/features/projects/components/ProjectSheet"
import { getApiErrorMessage } from "@/lib/api/getApiErrorMessage"
import { toTitleCase } from "@/lib/utils"

export default function DashboardPage() {
  const { data, error, refetch } = useDashboard()

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
      {data ? (
        data.totalProjects === 0 ? <NoProjects onSheetClosed={refetch} /> : <Summary data={data} />
      ) : error ? (
        <div className="py-10 text-center text-muted-foreground">
          <p>Could not load the dashboard: {getApiErrorMessage(error)}</p>
          <Button variant="outline" className="mt-4" onClick={() => refetch()}>Try again</Button>
        </div>
      ) : (
        <DashboardSkeleton />
      )}
    </div>
  )
}

function Summary({ data }: { data: DashboardSummary }) {
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active projects" value={data.activeProjects} icon={Folder} />
        <StatCard label="Open tickets" value={data.openTickets} icon={CircleDot} />
        <StatCard label="Urgent tickets" value={data.urgentTickets} icon={Flame} />
        <StatCard label="Assigned to me" value={data.assignedToMe} icon={UserCheck} />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <BarList
          title="Tickets by status"
          description="All tickets"
          emptyText="No tickets yet."
          items={data.ticketsByStatus.map(({ status, count }) => ({ label: toTitleCase(status), count }))}
        />
        <BarList
          title="Tickets by priority"
          description="Open tickets only"
          emptyText="No open tickets."
          items={data.openTicketsByPriority.map(({ priority, count }) => ({ label: toTitleCase(priority), count }))}
        />
        <TicketList
          title="My tickets"
          description="Open tickets assigned to you, most urgent first"
          emptyText="Nothing is assigned to you."
          tickets={data.myTickets}
        />
        <TicketList
          title="Recently updated"
          description="Latest changes across all projects"
          emptyText="No tickets yet."
          tickets={data.recentTickets}
          showAssignee
        />
      </div>
    </>
  )
}

function NoProjects({ onSheetClosed }: { onSheetClosed: () => void }) {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const canCreate = user?.role === "ADMIN" || user?.role === "OWNER"

  const handleOpenChange = (next: boolean) => {
    setOpen(next)
    if (!next) onSheetClosed()
  }

  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia><NoProjectsIllustration /></EmptyMedia>
        <EmptyTitle>No projects yet</EmptyTitle>
        <EmptyDescription>
          {canCreate
            ? "Create your first project to start tracking tickets."
            : "Once an admin creates a project, its tickets will show up here."}
        </EmptyDescription>
      </EmptyHeader>
      {canCreate && (
        <EmptyContent>
          <Button onClick={() => setOpen(true)}>Create Project</Button>
        </EmptyContent>
      )}
      <ProjectSheet open={open} mode="create" onOpenChange={handleOpenChange} />
    </Empty>
  )
}

function DashboardSkeleton() {
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-64 rounded-xl" />)}
      </div>
    </>
  )
}
