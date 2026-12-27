import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { PUBLIC_USER_SELECT } from '../users/user-select.js';
import { CreateTicketCommentDto } from './dto/create-ticket-comment.dto.js';
import { UpdateTicketCommentDto } from './dto/update-ticket-comment.dto.js';

@Injectable()
export class TicketCommentsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createTicketCommentDto: CreateTicketCommentDto, actor: AuthenticatedUser) {
    const ticket = await this.prisma.ticket.findFirst({
      where: {
        id: createTicketCommentDto.ticketId,
        project: { organizationId: actor.organizationId! },
      },
      select: { id: true },
    });
    if (!ticket) throw new NotFoundException('Ticket not found');

    return this.prisma.ticketComment.create({
      data: {
        comment: createTicketCommentDto.comment,
        ticketId: ticket.id,
        userId: actor.id,
      }
    });
  }

  async findOne(id: string, organizationId?: string) {
    // Without this check Prisma would ignore an undefined organizationId filter.
    if (!organizationId) throw new NotFoundException('Comment not found');

    const comment = await this.prisma.ticketComment.findFirst({
      where: { id, ticket: { project: { organizationId } } },
      include: { user: { select: PUBLIC_USER_SELECT } }
    });
    if (!comment) throw new NotFoundException('Comment not found');
    return comment;
  }

  async update(id: string, updateTicketCommentDto: UpdateTicketCommentDto, actor: AuthenticatedUser) {
    const comment = await this.findOne(id, actor.organizationId);
    if (comment.userId !== actor.id) {
      throw new ForbiddenException('You can only edit your own comments');
    }

    return this.prisma.ticketComment.update({
      where: { id },
      data: {
        comment: updateTicketCommentDto.comment,
      }
    });
  }

  async remove(id: string, actor: AuthenticatedUser) {
    const comment = await this.findOne(id, actor.organizationId);
    const isModerator = actor.role === 'ADMIN' || actor.role === 'OWNER';
    if (comment.userId !== actor.id && !isModerator) {
      throw new ForbiddenException('You can only delete your own comments');
    }

    return this.prisma.ticketComment.delete({
      where: { id },
    });
  }
}
