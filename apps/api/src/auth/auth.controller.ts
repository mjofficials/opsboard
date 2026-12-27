import { Body, Controller, HttpCode, HttpStatus, Post, Res, Get, UseGuards, Req } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { EmailDto } from './dto/email.dto.js';
import { VerifyEmailDto } from './dto/verify-email.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { LimitAttempts } from './attempt-limit.js';
import type { Response, Request } from 'express';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from './jwt-auth.guard.js';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private configService: ConfigService
  ) {}

  @Post('register')
  @LimitAttempts(10, 15)
  @ApiOperation({ summary: 'Register a new user' })
  @ApiResponse({ status: 201, description: 'User successfully registered.' })
  @ApiResponse({ status: 409, description: 'Email already exists.' })
  async register(@Body() registerDto: RegisterDto, @Res({ passthrough: true }) response: Response) {
    const session = await this.authService.register(registerDto);
    if (!session) {
      return { message: 'Check your email to confirm your address', emailVerificationRequired: true };
    }
    const { access_token, user } = session;
    
    const isProd = this.configService.get('NODE_ENV') === 'production';
    
    // Set HTTP-Only cookie
    response.cookie('access_token', access_token, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? 'none' : 'lax',
      maxAge: 24 * 60 * 60 * 1000, // 1 day
    });

    return { message: 'Registered successfully', user };
  }

  @HttpCode(HttpStatus.OK)
  @Post('login')
  @LimitAttempts(10, 1)
  @ApiOperation({ summary: 'Log in and receive a secure HTTP-Only cookie' })
  @ApiResponse({ status: 200, description: 'Logged in successfully.' })
  @ApiResponse({ status: 401, description: 'Invalid credentials.' })
  @ApiResponse({ status: 403, description: 'The email address is not confirmed yet.' })
  @ApiResponse({ status: 429, description: 'Too many attempts.' })
  async login(@Body() loginDto: LoginDto, @Res({ passthrough: true }) response: Response) {
    const { access_token, user } = await this.authService.login(loginDto);
    
    const isProd = this.configService.get('NODE_ENV') === 'production';
    
    // Set HTTP-Only cookie
    response.cookie('access_token', access_token, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? 'none' : 'lax',
      maxAge: 24 * 60 * 60 * 1000, // 1 day
    });

    return { message: 'Logged in successfully', user };
  }

  @HttpCode(HttpStatus.OK)
  @Post('verify-email')
  @LimitAttempts(10, 15)
  @ApiOperation({ summary: 'Confirm an email address with the token from the email' })
  @ApiResponse({ status: 200, description: 'Email address confirmed.' })
  @ApiResponse({ status: 400, description: 'The link is invalid, used or expired.' })
  @ApiResponse({ status: 429, description: 'Too many attempts.' })
  async verifyEmail(@Body() { token }: VerifyEmailDto) {
    await this.authService.verifyEmail(token);
    return { message: 'Email address confirmed' };
  }

  @HttpCode(HttpStatus.OK)
  @Post('resend-verification')
  @LimitAttempts(5, 15)
  @ApiOperation({ summary: 'Email a new link to confirm an address' })
  @ApiResponse({ status: 200, description: 'Same answer whether or not the account exists.' })
  @ApiResponse({ status: 429, description: 'Too many attempts.' })
  async resendVerification(@Body() { email }: EmailDto) {
    await this.authService.sendEmailVerification(email);
    return { message: 'If this account still needs confirming, a new link has been sent' };
  }

  @HttpCode(HttpStatus.OK)
  @Post('forgot-password')
  @LimitAttempts(5, 15)
  @ApiOperation({ summary: 'Email a link to set a new password' })
  @ApiResponse({ status: 200, description: 'Same answer whether or not the account exists.' })
  @ApiResponse({ status: 429, description: 'Too many attempts.' })
  async forgotPassword(@Body() { email }: EmailDto) {
    await this.authService.sendPasswordReset(email);
    return { message: 'If an account exists for this email, a reset link has been sent' };
  }

  @HttpCode(HttpStatus.OK)
  @Post('reset-password')
  @LimitAttempts(10, 15)
  @ApiOperation({ summary: 'Set a new password with the token from the email' })
  @ApiResponse({ status: 200, description: 'Password changed, and all sessions ended.' })
  @ApiResponse({ status: 400, description: 'The link is invalid, used or expired.' })
  @ApiResponse({ status: 429, description: 'Too many attempts.' })
  async resetPassword(@Body() { token, password }: ResetPasswordDto) {
    await this.authService.resetPassword(token, password);
    return { message: 'Password changed successfully' };
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  @ApiOperation({ summary: 'Get current logged in user' })
  @ApiResponse({ status: 200, description: 'Current user returned.' })
  @ApiResponse({ status: 401, description: 'Unauthorized.' })
  async getMe(@Req() req: Request) {
    return { user: req.user };
  }

  @HttpCode(HttpStatus.OK)
  @Post('logout')
  @ApiOperation({ summary: 'Log out and clear cookie' })
  @ApiResponse({ status: 200, description: 'Logged out successfully.' })
  async logout(@Res({ passthrough: true }) response: Response) {
    response.clearCookie('access_token');
    return { message: 'Logged out successfully' };
  }
}
