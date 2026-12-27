import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'crypto';
import { Resend } from 'resend';
import { PrismaService } from '../prisma/prisma.service.js';
import { TeamFilterDto } from './dto/team-filter.dto.js';
import { removeMembership } from '../users/membership.js';
import { CreateTeamDto } from './dto/create-team.dto.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';

const isSameEmail = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

// Case-insensitive matching uses ILIKE, where an unescaped _ or % in an email is a
// wildcard and would match other people's addresses.
const emailFilter = (email: string) =>
  ({ equals: email.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' }) as const;

@Injectable()
export class TeamsService {
  private resend: Resend;

  constructor(
    private readonly prisma: PrismaService,
    private configService: ConfigService,
  ) {
    const resendKey = this.configService.get<string>('RESEND_API_KEY') || process.env.RESEND_API_KEY;
    this.resend = new Resend(resendKey || 'mock_key');
  }

  async create(actor: AuthenticatedUser, createTeamDto: CreateTeamDto) {
    const { email, role } = createTeamDto;
    const organizationId = actor.organizationId!; // RolesGuard requires an active membership

    if (role === 'OWNER' && actor.role !== 'OWNER') {
      throw new ForbiddenException('Only an owner can invite another owner');
    }
    
    const existing = await this.prisma.organizationMember.findFirst({
      where: { organizationId, email: emailFilter(email) },
    });

    if (existing?.status === 'ACCEPTED') {
      throw new ConflictException('This person is already a member');
    }
    if (existing?.status === 'PENDING') {
      throw new ConflictException('Invitation already sent to this email');
    }

    const inviteToken = randomBytes(32).toString('hex');
    const invite = { email, role: role || 'MEMBER', status: 'PENDING', inviteToken } as const;
    const omit = { inviteToken: true } as const; // the token is only for the invited person

    // A rejected or expired invitation is sent again by reusing its row
    const member = existing
      ? await this.prisma.organizationMember.update({ where: { id: existing.id }, data: { ...invite, userId: null }, omit })
      : await this.prisma.organizationMember.create({ data: { ...invite, organizationId }, omit });

    const appUrl = this.configService.get<string>('NEXT_PUBLIC_APP_URL') || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const inviteUrl = `${appUrl}/invite?token=${inviteToken}`;
    
    const resendKey = this.configService.get<string>('RESEND_API_KEY') || process.env.RESEND_API_KEY;
    if (resendKey) {
      try {
        const res = await this.resend.emails.send({
          from: 'Opsboard <onboarding@opsboard.co.in>',
          to: email,
          subject: 'You have been invited to join Opsboard',
          html: `<p>You have been invited to join an organization on Opsboard.</p><p><a href="${inviteUrl}">Click here to accept the invitation</a></p>`
        });
        console.log('[Resend Email Success]:', res);
      } catch (error) {
        console.error('Failed to send invite email:', error);
      }
    } else {
      console.log(`\n[Mock Email] User invited. Link: ${inviteUrl}\n`);
    }

    return member;
  }

  async findAll(teamFilterDto: TeamFilterDto, organizationId: string) {
    const {role, status} = teamFilterDto;

    return this.prisma.organizationMember.findMany({
      where: { 
        organizationId,
        role,
        status,
      },
      omit: { inviteToken: true },
    });
  }

  async findOne(id: string, organizationId: string) {
    const member = await this.prisma.organizationMember.findFirst({
      where: { id, organizationId },
      omit: { inviteToken: true },
    });
    if (!member) throw new NotFoundException();
    return member;
  }

  async accept(id: string, userId: string, email: string) {
    const invite = await this.findPendingInvite(id, email);
    await this.assertNotMember(userId, invite.organizationId);

    return this.prisma.organizationMember.update({
      where: { id },
      data: {
        status: 'ACCEPTED',
        userId, // link the user
        inviteToken: null,
      }
    });
  }

  async findInviteByToken(token: string) {
    const member = await this.prisma.organizationMember.findUnique({
      where: { inviteToken: token },
      select: { email: true, role: true, status: true, organization: { select: { name: true } } },
    });
    if (!member || member.status !== 'PENDING') {
      throw new NotFoundException('This invitation is invalid or has already been used');
    }

    const account = await this.prisma.user.findFirst({
      where: { email: emailFilter(member.email) },
      select: { email: true },
    });

    return {
      email: account?.email ?? member.email, // logging in needs the account's exact spelling
      role: member.role,
      organizationName: member.organization.name,
      hasAccount: !!account,
    };
  }

  async acceptInviteByToken(token: string, userId: string, email: string) {
    const member = await this.prisma.organizationMember.findUnique({ where: { inviteToken: token } });
    
    if (!member) throw new NotFoundException('Invalid or expired invitation token');
    if (!isSameEmail(member.email, email)) throw new ConflictException('This invitation was sent to a different email address');
    if (member.status !== 'PENDING') throw new ConflictException('This invitation has already been processed');
    await this.assertNotMember(userId, member.organizationId);

    return this.prisma.organizationMember.update({
      where: { id: member.id },
      omit: { inviteToken: true },
      data: {
        status: 'ACCEPTED',
        userId,
        inviteToken: null,
      }
    });
  }

  async reject(id: string, email: string) {
    await this.findPendingInvite(id, email);

    return this.prisma.organizationMember.update({
      where: { id },
      data: {
        status: 'REJECTED',
        inviteToken: null,
      }
    });
  }

  async remove(id: string, actor: AuthenticatedUser) {
    const member = await this.findOne(id, actor.organizationId!);
    if (member.role === 'OWNER' && actor.role !== 'OWNER') {
      throw new ForbiddenException('Only an owner can remove another owner');
    }
    if (member.userId === actor.id) {
      throw new ForbiddenException('You cannot remove yourself from the organization');
    }

    await removeMembership(this.prisma, member);
    return member;
  }

  private async assertNotMember(userId: string, organizationId: string) {
    const existing = await this.prisma.organizationMember.findFirst({ where: { userId, organizationId } });
    if (existing) throw new ConflictException('You are already a member of this organization');
  }

  /** Invites can only be answered by the person they were sent to. */
  private async findPendingInvite(id: string, email: string) {
    const member = await this.prisma.organizationMember.findUnique({ where: { id } });
    if (!member || !isSameEmail(member.email, email)) throw new NotFoundException('Invitation not found');
    if (member.status !== 'PENDING') throw new ConflictException('This invitation has already been processed');
    return member;
  }
}
