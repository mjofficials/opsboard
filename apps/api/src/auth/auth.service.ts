import { BadRequestException, Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { EmailService } from '../email/email.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';

const MINUTE = 60_000;
const RESET_LINK_LIFETIME = 60 * MINUTE;

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private emailService: EmailService
  ) {}

  async register(registerDto: RegisterDto) {
    const existingUser = await this.prisma.user.findUnique({
      where: { email: registerDto.email }
    });

    if (existingUser) {
      throw new ConflictException('Email already exists');
    }

    const hashedPassword = await bcrypt.hash(registerDto.password, 10);

    const user = await this.prisma.user.create({
      data: {
        email: registerDto.email,
        password: hashedPassword,
        name: registerDto.name,
      },
      include: {
        memberships: {
          include: { organization: true },
          orderBy: { createdAt: 'asc' }
        }
      }
    } as any);

    const activeMembership = (user as any).memberships[0];
    const payload = { sub: user.id, email: user.email, tenantId: activeMembership?.organizationId, sessionVersion: user.sessionVersion };

    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        tenant_id: activeMembership?.organizationId,
        organizationId: activeMembership?.organizationId,
        organizations: (user as any).memberships.map((m: any) => ({
          organizationId: m.organizationId,
          role: m.role,
          name: m.organization.name,
          logo_path: m.organization.logoPath
        }))
      }
    };
  }

  async login(loginDto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: loginDto.email },
      include: {
        memberships: {
          include: { organization: true },
          orderBy: { createdAt: 'asc' }
        }
      }
    } as any);

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(loginDto.password, user.password);

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('This account is not active');
    }

    const activeMembership = (user as any).memberships[0];
    const payload = { sub: user.id, email: user.email, tenantId: activeMembership?.organizationId, sessionVersion: user.sessionVersion };
    
    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        tenant_id: activeMembership?.organizationId,
        organizationId: activeMembership?.organizationId,
        organizations: (user as any).memberships.map((m: any) => ({
          organizationId: m.organizationId,
          role: m.role,
          name: m.organization.name,
          logo_path: m.organization.logoPath
        }))
      }
    };
  }

  async sendPasswordReset(email: string) {
    const token = randomBytes(32).toString('hex');
    const now = Date.now();
    // One statement for every case, so the response time doesn't reveal if the account exists.
    // Skipped if a link was sent less than a minute ago, so nobody's inbox can be flooded.
    const { count } = await this.prisma.user.updateMany({
      where: {
        email,
        status: 'ACTIVE',
        OR: [
          { passwordResetExpiresAt: null },
          { passwordResetExpiresAt: { lt: new Date(now + RESET_LINK_LIFETIME - MINUTE) } },
        ],
      },
      data: { passwordResetHash: hashToken(token), passwordResetExpiresAt: new Date(now + RESET_LINK_LIFETIME) },
    });
    if (count === 0) return;

    // Not awaited, for the same reason. sendLink never throws.
    void this.emailService.sendLink(
      email,
      'Reset your Opsboard password',
      'Someone asked to reset the password of your Opsboard account. The link works once and expires in one hour. If this was not you, you can ignore this email.',
      { label: 'Set a new password', url: this.emailService.webUrl(`/reset-password?token=${token}`) },
    );
  }

  async resetPassword(token: string, newPassword: string) {
    const password = await bcrypt.hash(newPassword, 10);
    // Checking and clearing the token in one statement means it can only be used once
    const { count } = await this.prisma.user.updateMany({
      where: { passwordResetHash: hashToken(token), passwordResetExpiresAt: { gt: new Date() }, status: 'ACTIVE' },
      data: { password, passwordResetHash: null, passwordResetExpiresAt: null, sessionVersion: { increment: 1 } },
    });
    if (count === 0) throw new BadRequestException('This link is invalid or has expired. Please request a new one.');
  }
}
