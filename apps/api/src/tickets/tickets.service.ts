import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { assertAssigneeInOrganization } from '../users/membership.js';
import { CreateTicketDto } from './dto/create-ticket.dto.js';
import { UpdateTicketDto } from './dto/update-ticket.dto.js';
import { PUBLIC_USER_SELECT } from '../users/user-select.js';

const USER_RELATIONS = {
  assignee: { select: PUBLIC_USER_SELECT },
  creator: { select: PUBLIC_USER_SELECT },
} as const;

@Injectable()
export class TicketsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createTicketDto: CreateTicketDto, userId: string, projectId: string, organizationId: string) {
    await this.assertProjectInOrganization(projectId, organizationId);
    if (createTicketDto.assigneeId) {
      await assertAssigneeInOrganization(this.prisma, createTicketDto.assigneeId, organizationId);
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
        include: { ...USER_RELATIONS },
        orderBy: { createdAt: 'desc' },
      });
    }
    return this.prisma.ticket.findMany({
      where: { project: { organizationId } },
      include: { ...USER_RELATIONS, project: true },
      orderBy: { createdAt: 'desc' },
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

  async update(id: string, updateTicketDto: UpdateTicketDto, organizationId: string) {
    const ticket = await this.findOne(id, organizationId);

    const { title, description, status, priority, projectId, assigneeId } = updateTicketDto;
    if (projectId !== undefined) await this.assertProjectInOrganization(projectId, organizationId);
    if (assigneeId && assigneeId !== ticket.assigneeId) {
      await assertAssigneeInOrganization(this.prisma, assigneeId, organizationId);
    }

    return this.prisma.ticket.update({
      where: { id },
      data: { title, description, status, priority, projectId, assigneeId },
      include: USER_RELATIONS,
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

  private async assertProjectInOrganization(projectId: string, organizationId: string) {
    const project = await this.prisma.project.findFirst({ where: { id: projectId, organizationId } });
    if (!project) throw new NotFoundException('Project not found or access denied');
  }
}
