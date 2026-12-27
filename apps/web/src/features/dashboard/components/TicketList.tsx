import Link from "next/link"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { TICKET_PRIORITY_CLASSES } from "@/features/tickets/enums"
import { toTitleCase } from "@/lib/utils"
import type { DashboardTicket } from "../types"

interface TicketListProps {
  title: string
  description: string
  emptyText: string
  tickets: DashboardTicket[]
  showAssignee?: boolean
}

export function TicketList({ title, description, emptyText, tickets, showAssignee = false }: TicketListProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="px-3">
        {tickets.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">{emptyText}</p>
        ) : (
          <ul>
            {tickets.map((ticket) => (
              <li key={ticket.id}>
                <Link
                  href={`/projects/${ticket.project.id}?ticketId=${ticket.id}`}
                  className="block rounded-md px-3 py-2.5 transition-colors hover:bg-muted/50"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="truncate text-sm font-medium">{ticket.title}</span>
                    <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${TICKET_PRIORITY_CLASSES[ticket.priority]}`}>
                      {toTitleCase(ticket.priority)}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-3 text-xs text-muted-foreground">
                    <span className="truncate">
                      {ticket.project.name} · {toTitleCase(ticket.status)}
                      {showAssignee && ` · ${ticket.assignee?.name ?? "Unassigned"}`}
                    </span>
                    <span className="shrink-0">{new Date(ticket.updatedAt).toLocaleDateString()}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
