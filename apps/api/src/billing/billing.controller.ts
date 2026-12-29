import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { BillingService } from './billing.service.js';
import { ConfirmPaymentDto } from './confirm-payment.dto.js';
import { SubscriptionsService } from './subscriptions.service.js';

@ApiTags('Billing')
@ApiCookieAuth('access_token')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN', 'OWNER')
@Controller('billing')
export class BillingController {
  constructor(
    private readonly billingService: BillingService,
    private readonly subscriptionsService: SubscriptionsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get the plan of the active organization, its use, and what every plan includes' })
  getOverview(@Req() req: { user: AuthenticatedUser }) {
    return this.billingService.getOverview(req.user.organizationId!);
  }

  @Post('checkout')
  @Roles('OWNER')
  @ApiOperation({ summary: 'Start paying for Pro. Returns what the Razorpay payment window needs' })
  startCheckout(@Req() req: { user: AuthenticatedUser }) {
    return this.subscriptionsService.startCheckout(req.user.organizationId!);
  }

  @Post('confirm')
  @Roles('OWNER')
  @ApiOperation({ summary: 'Unlock Pro after paying in the Razorpay payment window' })
  confirmPayment(@Body() { paymentId, signature }: ConfirmPaymentDto, @Req() req: { user: AuthenticatedUser }) {
    return this.subscriptionsService.confirmPayment(req.user.organizationId!, paymentId, signature);
  }

  @Post('cancel')
  @Roles('OWNER')
  @ApiOperation({ summary: 'Cancel Pro at the end of the paid month' })
  cancel(@Req() req: { user: AuthenticatedUser }) {
    return this.subscriptionsService.cancel(req.user.organizationId!);
  }
}
