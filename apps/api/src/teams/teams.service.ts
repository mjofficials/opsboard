import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { BillingService } from '../billing/billing.service.js';
import { EmailService } from '../email/email.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { TeamFilterDto } from './dto/team-filter.dto.js';
import { assertInviteNotExpired, INVITE_LIFETIME_DAYS, isInviteExpired, newInviteExpiry } from './invite-expiry.js';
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
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly billingService: BillingService,
  ) {}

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
    if (existing?.status === 'PENDING' && !isInviteExpired(existing)) {
      throw new ConflictException('Invitation already sent to this email');
    }

    await this.billingService.assertCanInvite(organizationId);

    const inviteToken = randomBytes(32).toString('hex');
    const invite = { email, role: role || 'MEMBER', status: 'PENDING', inviteToken, inviteExpiresAt: newInviteExpiry() } as const;
    const omit = { inviteToken: true } as const; // the token is only for the invited person

    // A rejected or expired invitation is sent again by reusing its row
    const member = existing
      ? await this.prisma.organizationMember.update({ where: { id: existing.id }, data: { ...invite, userId: null }, omit })
      : await this.prisma.organizationMember.create({ data: { ...invite, organizationId }, omit });

    await this.emailService.sendLink(
      email,
      'You have been invited to join Opsboard',
      `You have been invited to join an organization on Opsboard. The link expires in ${INVITE_LIFETIME_DAYS} days.`,
      { label: 'Click here to accept the invitation', url: this.emailService.webUrl(`/invite?token=${inviteToken}`) },
    );

    return member;
  }

  async findAll(teamFilterDto: TeamFilterDto, organizationId: string) {
    const {role, status} = teamFilterDto;

    await this.prisma.organizationMember.updateMany({
      where: { organizationId, status: 'PENDING', inviteExpiresAt: { lte: new Date() } },
      data: { status: 'EXPIRED' },
    });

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

  async accept(id: string, actor: AuthenticatedUser) {
    const invite = await this.findPendingInvite(id, actor);
    await this.assertNotMember(actor.id, invite.organizationId);
    await this.billingService.assertCanJoin(invite.organizationId);

    return this.prisma.organizationMember.update({
      where: { id },
      data: {
        status: 'ACCEPTED',
        userId: actor.id, // link the user
        inviteToken: null,
      }
    });
  }

  async findInviteByToken(token: string) {
    const member = await this.prisma.organizationMember.findUnique({
      where: { inviteToken: token },
      select: { email: true, role: true, status: true, inviteExpiresAt: true, organization: { select: { name: true } } },
    });
    if (member) assertInviteNotExpired(member);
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
    assertInviteNotExpired(member);
    if (member.status !== 'PENDING') throw new ConflictException('This invitation has already been processed');
    await this.assertNotMember(userId, member.organizationId);
    await this.billingService.assertCanJoin(member.organizationId);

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

  async reject(id: string, actor: AuthenticatedUser) {
    await this.findPendingInvite(id, actor);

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
  private async findPendingInvite(id: string, { email, emailVerified }: AuthenticatedUser) {
    if (!emailVerified) throw new ForbiddenException('Please confirm your email address first');
    const member = await this.prisma.organizationMember.findUnique({ where: { id } });
    if (!member || !isSameEmail(member.email, email)) throw new NotFoundException('Invitation not found');
    assertInviteNotExpired(member);
    if (member.status !== 'PENDING') throw new ConflictException('This invitation has already been processed');
    return member;
  }
}
