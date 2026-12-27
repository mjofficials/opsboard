import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { DashboardService } from './dashboard.service.js';

@ApiTags('Dashboard')
@ApiCookieAuth('access_token')
@UseGuards(JwtAuthGuard, RolesGuard)
// Requires an active organization, since Prisma ignores an undefined organizationId filter
@Roles('ADMIN', 'OWNER', 'MEMBER', 'VIEWER')
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  @ApiOperation({ summary: 'Get counts and ticket lists for the active organization' })
  getSummary(@Req() req: { user: AuthenticatedUser }) {
    return this.dashboardService.getSummary(req.user.organizationId!, req.user.id);
  }
}
