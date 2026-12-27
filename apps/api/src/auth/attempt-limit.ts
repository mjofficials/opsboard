import { applyDecorators, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard, type ThrottlerModuleOptions } from '@nestjs/throttler';
import type { Request } from 'express';

export const ATTEMPT_LIMIT_OPTIONS: ThrottlerModuleOptions = {
  throttlers: [{ limit: 10, ttl: 60_000 }],
  errorMessage: 'Too many attempts. Please wait a few minutes and try again.',
  // On Render every request arrives through its proxy. Cloudflare sets this header itself
  // and refuses requests that already have it; elsewhere anyone could fake it.
  getTracker: (req: Record<string, any>) =>
    (process.env.RENDER && (req as Request).get('cf-connecting-ip')) || (req as Request).ip!,
};

/** Limits how often one IP address can call a route. */
export const LimitAttempts = (limit: number, minutes: number) =>
  applyDecorators(UseGuards(ThrottlerGuard), Throttle({ default: { limit, ttl: minutes * 60_000 } }));
