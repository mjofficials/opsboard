import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { AuthModule } from '../auth/auth.module.js';
import { BillingWebhookController } from './billing-webhook.controller.js';
import { BillingController } from './billing.controller.js';
import { BillingService } from './billing.service.js';
import { RazorpayService } from './razorpay.service.js';
import { SubscriptionsService } from './subscriptions.service.js';

@Module({
  imports: [AuthModule, PassportModule],
  controllers: [BillingController, BillingWebhookController],
  providers: [BillingService, SubscriptionsService, RazorpayService],
  exports: [BillingService, SubscriptionsService],
})
export class BillingModule {}
