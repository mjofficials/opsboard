import { Body, Controller, Headers, HttpCode, Post, Req, UnauthorizedException, type RawBodyRequest } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { RazorpayService } from './razorpay.service.js';
import { SubscriptionsService } from './subscriptions.service.js';

/** Public on purpose: Razorpay calls it, and proves who it is with a signature. */
@ApiTags('Billing')
@Controller('billing/webhook')
export class BillingWebhookController {
  constructor(
    private readonly razorpay: RazorpayService,
    private readonly subscriptionsService: SubscriptionsService,
  ) {}

  @Post()
  @HttpCode(200)
  @ApiOperation({ summary: 'Called by Razorpay when a subscription changes' })
  async handle(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-razorpay-signature') signature: string | undefined,
    @Body() body: any,
  ) {
    if (!req.rawBody || !signature || !this.razorpay.isWebhookSignatureValid(req.rawBody, signature)) {
      throw new UnauthorizedException('Invalid signature');
    }
    await this.subscriptionsService.handleWebhook(body?.payload?.subscription?.entity?.id);
    return { received: true };
  }
}
