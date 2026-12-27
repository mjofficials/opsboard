import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Req, Query } from '@nestjs/common';
import { TeamsService } from './teams.service.js';
import { CreateTeamDto } from './dto/create-team.dto.js';
import { UpdateTeamDto } from './dto/update-team.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { ApiCookieAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { TeamFilterDto } from './dto/team-filter.dto.js';

@ApiTags('Teams')
@ApiCookieAuth('access_token')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('teams')
export class TeamsController {
  constructor(private readonly teamsService: TeamsService) {}

  @Post()
  @Roles('ADMIN', 'OWNER')
  @ApiOperation({ summary: 'Invite a team member' })
  @ApiResponse({ status: 201, description: 'Invitation sent.' })
  create(@Body() createTeamDto: CreateTeamDto, @Req() req: any) {
    return this.teamsService.create(req.user, createTeamDto);
  }

  @Get()
  @Roles('ADMIN', 'OWNER')
  @ApiOperation({ summary: 'Get all team members' })
  @ApiResponse({ status: 200, description: 'Return all team members.' })
  findAll(@Query() teamFilterDto: TeamFilterDto, @Req() req: any) {
    return this.teamsService.findAll(teamFilterDto, req.user.organizationId);
  }

  @Get(':id')
  @Roles('ADMIN', 'OWNER')
  @ApiOperation({ summary: 'Get a team member by id' })
  @ApiResponse({ status: 200, description: 'Return the team member.' })
  findOne(@Param('id') id: string, @Req() req: any) {
    return this.teamsService.findOne(id, req.user.organizationId);
  }

  @Post(':id/accept')
  @ApiOperation({ summary: 'Accept a team invitation' })
  @ApiResponse({ status: 200, description: 'Invitation accepted.' })
  accept(@Param('id') id: string, @Req() req: any) {
    return this.teamsService.accept(id, req.user.id, req.user.email);
  }

  @Post('accept-invite')
  @ApiOperation({ summary: 'Accept a team invitation via token' })
  @ApiResponse({ status: 200, description: 'Invitation accepted.' })
  acceptInvite(@Body('token') token: string, @Req() req: any) {
    return this.teamsService.acceptInviteByToken(token, req.user.id, req.user.email);
  }

  @Post(':id/reject')
  @ApiOperation({ summary: 'Reject a team invitation' })
  @ApiResponse({ status: 200, description: 'Invitation rejected.' })
  reject(@Param('id') id: string, @Req() req: any) {
    return this.teamsService.reject(id, req.user.email);
  }

  @Delete(':id')
  @Roles('ADMIN', 'OWNER')
  @ApiOperation({ summary: 'Remove a team member' })
  @ApiResponse({ status: 200, description: 'The team member has been removed.' })
  remove(@Param('id') id: string, @Req() req: any) {
    return this.teamsService.remove(id, req.user);
  }
}
