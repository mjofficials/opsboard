import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Req, Query } from '@nestjs/common';
import { TicketsService } from './tickets.service.js';
import { CreateTicketDto } from './dto/create-ticket.dto.js';
import { UpdateTicketDto } from './dto/update-ticket.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

@ApiTags('Tickets')
@ApiCookieAuth('access_token')
@UseGuards(JwtAuthGuard, RolesGuard)
// Default for every route: requires an active organization, since Prisma ignores
// an undefined organizationId filter and would return every organization's data.
@Roles('ADMIN', 'OWNER', 'MEMBER', 'VIEWER')
@Controller('tickets')
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  @Post()
  @Roles('ADMIN', 'OWNER', 'MEMBER')
  @ApiOperation({ summary: 'Create a ticket' })
  create(@Body() createTicketDto: CreateTicketDto, @Req() req: any) {
    return this.ticketsService.create(createTicketDto, req.user.id, createTicketDto.projectId, req.user.organizationId);
  }

  @Get()
  @ApiOperation({ summary: 'List all tickets' })
  findAll(@Req() req: any, @Query('projectId') projectId?: string) {
    return this.ticketsService.findAll(req.user.organizationId, projectId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a specific ticket' })
  findOne(@Param('id') id: string, @Req() req: any) {
    return this.ticketsService.findOne(id, req.user.organizationId);
  }

  @Get(':id/comments')
  @ApiOperation({ summary: 'Get comments for a ticket' })
  findComments(@Param('id') id: string, @Req() req: any) {
    return this.ticketsService.findComments(id, req.user.organizationId);
  }

  @Patch(':id')
  @Roles('ADMIN', 'OWNER', 'MEMBER')
  @ApiOperation({ summary: 'Update a ticket' })
  update(@Param('id') id: string, @Body() updateTicketDto: UpdateTicketDto, @Req() req: any) {
    return this.ticketsService.update(id, updateTicketDto, req.user.organizationId);
  }

  @Delete(':id')
  @Roles('ADMIN', 'OWNER')
  @ApiOperation({ summary: 'Delete a ticket' })
  remove(@Param('id') id: string, @Req() req: any) {
    return this.ticketsService.remove(id, req.user.organizationId);
  }
}
