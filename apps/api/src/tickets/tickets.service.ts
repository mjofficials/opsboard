import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { PUBLIC_USER_SELECT } from '../users/user-select.js';

const USER_RELATIONS = {
  assignee: { select: PUBLIC_USER_SELECT },
  creator: { select: PUBLIC_USER_SELECT },
} as const;

@Injectable()
export class TicketsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createTicketDto: any, userId: string, projectId: string, organizationId: string) {
    await this.assertProjectInOrganization(projectId, organizationId);
    if (createTicketDto.assigneeId) {
      await this.assertAssigneeInOrganization(createTicketDto.assigneeId, organizationId);
    }

    return this.prisma.ticket.create({
      data: {
        title: createTicketDto.title,
        description: createTicketDto.description,
        status: createTicketDto.status || 'OPEN',
        priority: createTicketDto.priority || 'MEDIUM',
        projectId: projectId,
        assigneeId: createTicketDto.assigneeId || null,
        createdBy: userId,
      },
    });
  }

  async findAll(organizationId: string, projectId?: string) {
    if (projectId) {
      return this.prisma.ticket.findMany({
        where: { projectId, project: { organizationId } },
        include: { ...USER_RELATIONS }
      });
    }
    return this.prisma.ticket.findMany({
      where: { project: { organizationId } },
      include: { ...USER_RELATIONS, project: true }
    });
  }

  async findOne(id: string, organizationId: string) {
    const ticket = await this.prisma.ticket.findFirst({
      where: { id, project: { organizationId } },
      include: { ...USER_RELATIONS, comments: true }
    });
    if (!ticket) throw new NotFoundException();
    return ticket;
  }

  async update(id: string, updateTicketDto: any, organizationId: string) {
    await this.findOne(id, organizationId);

    // Copy known fields only: the body is not validated, and passing it straight to
    // Prisma would allow nested writes to related records such as users.
    const { title, description, status, priority, projectId, assigneeId } = updateTicketDto;
    if (projectId !== undefined) await this.assertProjectInOrganization(projectId, organizationId);
    if (assigneeId) await this.assertAssigneeInOrganization(assigneeId, organizationId);

    return this.prisma.ticket.update({
      where: { id },
      data: { title, description, status, priority, projectId, assigneeId },
    });
  }

  async remove(id: string, organizationId: string) {
    await this.findOne(id, organizationId);
    return this.prisma.ticket.delete({
      where: { id },
    });
  }

  async findComments(ticketId: string, organizationId: string) {
    await this.findOne(ticketId, organizationId);
    return this.prisma.ticketComment.findMany({
      where: { ticketId },
      include: { user: { select: PUBLIC_USER_SELECT } }
    });
  }

  private async assertProjectInOrganization(projectId: unknown, organizationId: string) {
    const project = typeof projectId === 'string'
      && await this.prisma.project.findFirst({ where: { id: projectId, organizationId } });
    if (!project) throw new NotFoundException('Project not found or access denied');
  }

  private async assertAssigneeInOrganization(userId: unknown, organizationId: string) {
    const member = typeof userId === 'string'
      && await this.prisma.organizationMember.findFirst({ where: { userId, organizationId } });
    if (!member) throw new NotFoundException('Assignee not found in this organization');
  }
}
