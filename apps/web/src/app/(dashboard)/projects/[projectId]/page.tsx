"use client"

import { NoTicketsIllustration } from "@/components/brand/illustrations"
import { ALL, FilterSelect, SearchInput } from "@/components/common/ListFilters"
import { Loading } from "@/components/common/Loading"
import { Button } from "@/components/ui/button"
import { useProject } from "@/features/projects/hooks/useProjects"
import { TicketSheet, TicketSheetMode } from "@/features/tickets/components/TicketSheet"
import { TicketWorkspaceDetail } from "@/features/tickets/components/TicketWorkspaceDetail"
import { useTickets } from "@/features/tickets/hooks/useTickets"
import { TICKET_PRIORITIES, TICKET_PRIORITY_CLASSES, TICKET_STATUSES } from "@/features/tickets/enums"
import { matchesSearch } from "@/lib/matchesSearch"
import { formatDate, toTitleCase } from "@/lib/utils"
import { ArrowLeft, Plus, Ticket as TicketIcon } from "lucide-react"
import { useAuth } from "@/features/auth/hooks/useAuth"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { use, useState } from "react"

interface SheetState {
  open: boolean
  mode: TicketSheetMode
  ticketId?: string
}

const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: toTitleCase(value) }))

const CLOSED: SheetState = { open: false, mode: "create" }

export default function ProjectWorkspacePage({ params }: { params: Promise<{ projectId: string }> }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { projectId } = use(params)
  const [sheet, setSheet] = useState<SheetState>(CLOSED)
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState(ALL)
  const [priority, setPriority] = useState(ALL)

  const ticketId = searchParams.get("ticketId")

  const { data: project, isLoading: projectLoading } = useProject(projectId)
  const { tickets = [], isLoading: ticketsLoading } = useTickets(projectId)
  const { user } = useAuth()
  
  const isViewer = user?.role === 'VIEWER'

  const shownTickets = tickets.filter((ticket) =>
    (status === ALL || ticket.status === status) &&
    (priority === ALL || ticket.priority === priority) &&
    matchesSearch(search, [ticket.title, ticket.description, ticket.assignee?.name])
  )

  if (projectLoading || ticketsLoading) {
    return <Loading text="Loading workspace..." />
  }

  const openSheet = (mode: TicketSheetMode, ticketId?: string) =>
    setSheet({ open: true, mode, ticketId })

  if (!project) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        Project not found.
        <br />
        <Button variant="link" onClick={() => router.push("/projects")}>Go back to projects</Button>
      </div>
    )
  }

  return (
    <>
      {/* Below lg there is no room for both panes: an open ticket takes the place of the list */}
      <div className="flex flex-col lg:h-[calc(100vh-6rem)] lg:overflow-hidden">
        {/* Header */}
        <div className="flex items-center gap-4 pb-4 border-b shrink-0">
          <Button variant="ghost" size="icon" className="cursor-pointer" onClick={() => router.push("/projects")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{project.name}</h1>
            <p className={`text-sm text-muted-foreground ${ticketId ? "max-lg:hidden" : ""}`}>{project.description}</p>
          </div>
        </div>

        {ticketId && (
          <Button asChild variant="outline" size="sm" className="mt-4 self-start lg:hidden">
            <Link href={`/projects/${projectId}`}><ArrowLeft /> All tickets</Link>
          </Button>
        )}

        {/* Split Pane */}
        <div className="flex flex-1 pt-4 gap-6 lg:overflow-hidden">
          {/* Left Pane: Ticket List */}
          <div className={`w-full lg:w-1/3 lg:min-w-80 flex flex-col border rounded-lg bg-card shadow-glass overflow-hidden shrink-0 ${ticketId ? "max-lg:hidden" : ""}`}>
            <div className="p-4 border-b bg-muted/30 font-medium flex items-center justify-between">
              <span>{`Issues (${shownTickets.length === tickets.length ? "" : `${shownTickets.length} of `}${tickets.length})`}</span>
              {!isViewer && (
                <Button size="sm" className="h-8 shadow-sm" onClick={() => openSheet("create")}>
                  <Plus className="mr-2 h-4 w-4" /> Add Ticket
                </Button>
              )}
            </div>
            {tickets.length > 0 && (
              <div className="grid grid-cols-2 gap-2 border-b p-2">
                <SearchInput label="Search tickets" value={search} onChange={setSearch} className="col-span-2" />
                <FilterSelect
                  label="Status"
                  allLabel="All statuses"
                  options={toOptions(TICKET_STATUSES)}
                  value={status}
                  onChange={setStatus}
                  className="w-full"
                />
                <FilterSelect
                  label="Priority"
                  allLabel="All priorities"
                  options={toOptions(TICKET_PRIORITIES)}
                  value={priority}
                  onChange={setPriority}
                  className="w-full"
                />
              </div>
            )}
            <div className="flex-1 overflow-y-auto p-2 space-y-2">
              {tickets.length > 0 && shownTickets.length === 0 && (
                <p className="p-8 text-center text-sm text-muted-foreground">No tickets match your search.</p>
              )}
              {tickets.length === 0 ? (
                <div className="flex flex-col items-center gap-3 p-8 text-center text-sm text-muted-foreground">
                  <NoTicketsIllustration />
                  No tickets in this project yet.
                </div>
              ) : (
                shownTickets.map((ticket) => {
                  const isSelected = ticket.id === ticketId;
                  return (
                    <button
                      key={ticket.id}
                      onClick={() => router.push(`/projects/${projectId}?ticketId=${ticket.id}`)}
                      className={`w-full text-left p-3 rounded-md transition-colors border cursor-pointer ${isSelected
                        ? "bg-primary/10 border-primary/30 ring-1 ring-primary/20"
                        : "border-transparent hover:border-border hover:bg-muted/50"
                        }`}
                    >
                      <div className="flex justify-between items-start gap-2 mb-2">
                        <span className="font-medium text-sm line-clamp-1">{ticket.title}</span>
                        <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded capitalize whitespace-nowrap ${TICKET_PRIORITY_CLASSES[ticket.priority]}`}>
                          {toTitleCase(ticket.priority)}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-xs text-muted-foreground">
                        <span className="capitalize">{toTitleCase(ticket.status)}</span>
                        <span className="truncate px-2">{ticket.assignee?.name ?? "Unassigned"}</span>
                        <span>{formatDate(ticket.createdAt)}</span>
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          </div>

          {/* Right Pane: Ticket Detail & Comments */}
          <div className={`min-w-0 flex-1 flex flex-col border rounded-lg bg-card shadow-glass overflow-hidden ${ticketId ? "" : "max-lg:hidden"}`}>
            {ticketId ? (
              <TicketWorkspaceDetail ticketId={ticketId} />
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground">
                <TicketIcon className="h-12 w-12 mb-4 opacity-20" />
                <p>Select a ticket to view details</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Ticket Sheet */}
      <TicketSheet
        open={sheet.open}
        mode={sheet.mode}
        ticketId={sheet.ticketId}
        onOpenChange={(open) => {
          if (!open) setSheet(CLOSED)
          else setSheet((s) => ({ ...s, open: true }))
        }}
      />
    </>
  )
}
