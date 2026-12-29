import { Module } from '@nestjs/common';
import { TeamsService } from './teams.service.js';
import { InvitesController } from './invites.controller.js';
import { TeamsController } from './teams.controller.js';
import { EmailModule } from '../email/email.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { BillingModule } from '../billing/billing.module.js';
import { PassportModule } from '@nestjs/passport';

@Module({
  imports: [AuthModule, BillingModule, EmailModule, PassportModule],
  controllers: [TeamsController, InvitesController],
  providers: [TeamsService],
})
export class TeamsModule {}
