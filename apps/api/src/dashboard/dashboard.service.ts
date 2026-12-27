import { Injectable } from '@nestjs/common';
import { TicketPriority, TicketStatus, type Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { PUBLIC_USER_SELECT } from '../users/user-select.js';

const LIST_SIZE = 5;
const DONE_STATUSES: TicketStatus[] = ['RESOLVED', 'CLOSED'];

const TICKET_SUMMARY = {
  id: true,
  title: true,
  status: true,
  priority: true,
  updatedAt: true,
  assignee: { select: PUBLIC_USER_SELECT },
  project: { select: { id: true, name: true } },
} satisfies Prisma.TicketSelect;

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary(organizationId: string, userId: string) {
    const inOrganization = { project: { organizationId } };
    const myOpenTickets = { ...inOrganization, assigneeId: userId, status: { notIn: DONE_STATUSES } };

    const [totalProjects, activeProjects, groups, assignedToMe, myTickets, recentTickets] = await Promise.all([
      this.prisma.project.count({ where: { organizationId } }),
      this.prisma.project.count({ where: { organizationId, status: 'ACTIVE' } }),
      this.prisma.ticket.groupBy({ by: ['status', 'priority'], where: inOrganization, _count: { _all: true } }),
      this.prisma.ticket.count({ where: myOpenTickets }),
      this.prisma.ticket.findMany({
        where: myOpenTickets,
        // Enums sort in the order the schema declares them, so this is most urgent first
        orderBy: [{ priority: 'desc' }, { updatedAt: 'desc' }],
        take: LIST_SIZE,
        select: TICKET_SUMMARY,
      }),
      this.prisma.ticket.findMany({
        where: inOrganization,
        orderBy: { updatedAt: 'desc' },
        take: LIST_SIZE,
        select: TICKET_SUMMARY,
      }),
    ]);

    const openGroups = groups.filter((group) => !DONE_STATUSES.includes(group.status));
    const sum = (rows: typeof groups) => rows.reduce((total, row) => total + row._count._all, 0);
    // Listed from the enums so that empty statuses and priorities are included as 0
    const ticketsByStatus = Object.values(TicketStatus).map((status) => ({
      status, count: sum(groups.filter((group) => group.status === status)),
    }));
    const openTicketsByPriority = Object.values(TicketPriority).map((priority) => ({
      priority, count: sum(openGroups.filter((group) => group.priority === priority)),
    }));

    return {
      totalProjects,
      activeProjects,
      openTickets: sum(openGroups),
      urgentTickets: sum(openGroups.filter((group) => group.priority === 'URGENT')),
      assignedToMe,
      ticketsByStatus,
      openTicketsByPriority,
      myTickets,
      recentTickets,
    };
  }
}
