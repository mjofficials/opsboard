import type { Ticket, TicketPriority, TicketStatus } from '../tickets/types';

export type DashboardTicket = Pick<Ticket, 'id' | 'title' | 'status' | 'priority' | 'updatedAt' | 'assignee'> & {
  project: { id: string; name: string };
};

/** "Open" means every status except Resolved and Closed. */
export interface DashboardSummary {
  totalProjects: number;
  activeProjects: number;
  openTickets: number;
  urgentTickets: number;
  assignedToMe: number;
  ticketsByStatus: { status: TicketStatus; count: number }[];
  openTicketsByPriority: { priority: TicketPriority; count: number }[];
  myTickets: DashboardTicket[];
  recentTickets: DashboardTicket[];
}
