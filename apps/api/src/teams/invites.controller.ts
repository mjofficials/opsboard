import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { TeamsService } from './teams.service.js';

/**
 * Public on purpose: the invite page needs this before the person has logged in.
 * The unguessable token from the invite link is what grants access.
 */
@ApiTags('Invites')
@Controller('invites')
export class InvitesController {
  constructor(private readonly teamsService: TeamsService) {}

  @Get(':token')
  @ApiOperation({ summary: 'Get a pending invitation by its token' })
  @ApiResponse({ status: 200, description: 'Who the invitation is for, and which organization sent it.' })
  @ApiResponse({ status: 404, description: 'The token is invalid or has already been used.' })
  @ApiResponse({ status: 410, description: 'The invitation has expired.' })
  findOne(@Param('token') token: string) {
    return this.teamsService.findInviteByToken(token);
  }
}
