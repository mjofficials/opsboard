import { BadRequestException, ForbiddenException, Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { EmailService } from '../email/email.service.js';
import { isInviteExpired } from '../teams/invite-expiry.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';

const MINUTE = 60_000;
const RESET_LINK_LIFETIME = 60 * MINUTE;
const VERIFICATION_LINK_LIFETIME = 24 * 60 * MINUTE;

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private emailService: EmailService
  ) {}

  /** Returns a session, or null if the email address must be confirmed first. */
  async register(registerDto: RegisterDto) {
    const existingUser = await this.prisma.user.findUnique({
      where: { email: registerDto.email }
    });

    if (existingUser) {
      throw new ConflictException('Email already exists');
    }

    const emailVerified = await this.isInvited(registerDto);
    const hashedPassword = await bcrypt.hash(registerDto.password, 10);

    const user = await this.prisma.user.create({
      data: {
        email: registerDto.email,
        password: hashedPassword,
        name: registerDto.name,
        emailVerifiedAt: emailVerified ? new Date() : null,
      },
      include: {
        memberships: {
          include: { organization: true },
          orderBy: { createdAt: 'asc' }
        }
      }
    } as any);

    if (!emailVerified) {
      await this.sendEmailVerification(user.email);
      return null;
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

    if (!user.emailVerifiedAt) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'EMAIL_NOT_VERIFIED', // the login page offers a new link
        message: 'Please confirm your email address first, using the link we sent you.',
      });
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

  /** Sends a link to confirm the address, unless it is confirmed or was sent a link in the last minute. */
  async sendEmailVerification(email: string) {
    const token = randomBytes(32).toString('hex');
    const now = Date.now();
    const { count } = await this.prisma.user.updateMany({
      where: {
        email,
        status: 'ACTIVE',
        emailVerifiedAt: null,
        OR: [
          { emailVerificationExpiresAt: null },
          { emailVerificationExpiresAt: { lt: new Date(now + VERIFICATION_LINK_LIFETIME - MINUTE) } },
        ],
      },
      data: {
        pendingEmail: null, // this link confirms the current address
        emailVerificationHash: hashToken(token),
        emailVerificationExpiresAt: new Date(now + VERIFICATION_LINK_LIFETIME),
      },
    });
    if (count === 0) return;

    // Not awaited, so the response time doesn't reveal if the account exists. sendLink never throws.
    void this.emailService.sendLink(
      email,
      'Confirm your email for Opsboard',
      'Please confirm that this is your email address. The link expires in 24 hours. If you do not have an Opsboard account, you can ignore this email.',
      { label: 'Confirm my email', url: this.emailService.webUrl(`/verify-email?token=${token}`) },
    );
  }

  /** Sends a link to a new address. The current address stays in use until the link is opened. */
  async requestEmailChange(userId: string, newEmail: string) {
    const token = randomBytes(32).toString('hex');
    const now = Date.now();
    const { count } = await this.prisma.user.updateMany({
      where: {
        id: userId,
        OR: [
          { emailVerificationExpiresAt: null },
          { emailVerificationExpiresAt: { lt: new Date(now + VERIFICATION_LINK_LIFETIME - MINUTE) } },
        ],
      },
      data: {
        pendingEmail: newEmail,
        emailVerificationHash: hashToken(token),
        emailVerificationExpiresAt: new Date(now + VERIFICATION_LINK_LIFETIME),
      },
    });
    if (count === 0) throw new BadRequestException('A link was just sent. Please wait a minute before asking for another.');

    await this.emailService.sendLink(
      newEmail,
      'Confirm your new email for Opsboard',
      'Please confirm this address to use it for your Opsboard account. Until then, your old address stays in use. The link expires in 24 hours. If you did not ask for this, you can ignore this email.',
      { label: 'Confirm my new email', url: this.emailService.webUrl(`/verify-email?token=${token}`) },
    );
  }

  async verifyEmail(token: string) {
    const invalidLink = new BadRequestException('This link is invalid or has expired. If you already confirmed your email, just sign in.');
    const emailVerificationHash = hashToken(token);
    const user = await this.prisma.user.findFirst({
      where: { emailVerificationHash, emailVerificationExpiresAt: { gt: new Date() } },
      select: { id: true, pendingEmail: true, memberships: { select: { organizationId: true } } },
    });
    if (!user) throw invalidLink;

    const { id, pendingEmail } = user;
    const confirmed = {
      emailVerifiedAt: new Date(), pendingEmail: null, emailVerificationHash: null, emailVerificationExpiresAt: null,
    };
    // Matching the hash again means that the link only works once
    const where = { id, emailVerificationHash };
    try {
      if (!pendingEmail) {
        await this.prisma.user.update({ where, data: confirmed, select: { id: true } });
        return;
      }
      await this.prisma.$transaction([
        this.prisma.user.update({
          where,
          // Reset links sent to the old address must stop working
          data: { ...confirmed, email: pendingEmail, passwordResetHash: null, passwordResetExpiresAt: null },
          select: { id: true },
        }),
        // Unanswered invites to the new address, from organizations this person is already in
        this.prisma.organizationMember.deleteMany({
          where: { email: pendingEmail, userId: null, organizationId: { in: user.memberships.map(m => m.organizationId) } },
        }),
        this.prisma.organizationMember.updateMany({ where: { userId: id }, data: { email: pendingEmail } }),
      ]);
    } catch (error) {
      const code = error instanceof Prisma.PrismaClientKnownRequestError ? error.code : undefined;
      if (code === 'P2025') throw invalidLink; // used by another request in the meantime
      if (code === 'P2002') throw new ConflictException('Another account already uses this email address');
      throw error;
    }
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
      data: {
        password,
        emailVerifiedAt: new Date(), // the link proves the address too
        passwordResetHash: null,
        passwordResetExpiresAt: null,
        // Also cancels a change of address, in case someone else asked for it
        pendingEmail: null,
        emailVerificationHash: null,
        emailVerificationExpiresAt: null,
        sessionVersion: { increment: 1 },
      },
    });
    if (count === 0) throw new BadRequestException('This link is invalid or has expired. Please request a new one.');
  }

  /** Whether the person came from an invite link sent to this same address. */
  private async isInvited({ email, inviteToken }: RegisterDto) {
    if (!inviteToken) return false;
    const invite = await this.prisma.organizationMember.findUnique({
      where: { inviteToken },
      select: { email: true, status: true, inviteExpiresAt: true },
    });
    return invite?.status === 'PENDING' && !isInviteExpired(invite) && invite.email.toLowerCase() === email.toLowerCase();
  }
}
