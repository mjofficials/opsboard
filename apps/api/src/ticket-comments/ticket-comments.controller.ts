import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Req } from '@nestjs/common';
import { TicketCommentsService } from './ticket-comments.service.js';
import { CreateTicketCommentDto } from './dto/create-ticket-comment.dto.js';
import { UpdateTicketCommentDto } from './dto/update-ticket-comment.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { ApiCookieAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

@ApiTags('Ticket Comments')
@ApiCookieAuth('access_token')
@UseGuards(JwtAuthGuard, RolesGuard)
// Default for every route: requires an active organization, since Prisma ignores
// an undefined organizationId filter and would return every organization's data.
@Roles('ADMIN', 'OWNER', 'MEMBER', 'VIEWER')
@Controller('ticket-comments')
export class TicketCommentsController {
  constructor(private readonly ticketCommentsService: TicketCommentsService) {}

  @Post()
  @Roles('ADMIN', 'OWNER', 'MEMBER')
  @ApiOperation({ summary: 'Create a ticket comment' })
  create(@Body() createTicketCommentDto: CreateTicketCommentDto, @Req() req: any) {
    return this.ticketCommentsService.create(createTicketCommentDto, req.user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a specific ticket comment' })
  findOne(@Param('id') id: string, @Req() req: any) {
    return this.ticketCommentsService.findOne(id, req.user.organizationId);
  }

  @Patch(':id')
  @Roles('ADMIN', 'OWNER', 'MEMBER')
  @ApiOperation({ summary: 'Update a ticket comment' })
  update(@Param('id') id: string, @Body() updateTicketCommentDto: UpdateTicketCommentDto, @Req() req: any) {
    return this.ticketCommentsService.update(id, updateTicketCommentDto, req.user);
  }

  @Delete(':id')
  @Roles('ADMIN', 'OWNER', 'MEMBER')
  @ApiOperation({ summary: 'Delete a ticket comment' })
  remove(@Param('id') id: string, @Req() req: any) {
    return this.ticketCommentsService.remove(id, req.user);
  }
}
