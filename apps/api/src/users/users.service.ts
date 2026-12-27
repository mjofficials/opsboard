import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuthService } from '../auth/auth.service.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { removeMembership } from './membership.js';
import { UpdateUserDto } from './dto/update-user.dto.js';

const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
  ) {}

  async findAll(organizationId?: string) {
    if (!organizationId) return [];

    const members = await this.prisma.organizationMember.findMany({
      where: {
        organizationId,
        status: 'ACCEPTED',
      },
      select: {
        role: true,
        user: { select: USER_SELECT },
      },
    });

    return members.map(member => ({
      ...member.user,
      role: member.role,
    }));
  }

  async findOne(id: string, organizationId?: string) {
    const member = await this.findMembership(id, organizationId);
    return { ...member.user, role: member.role };
  }

  async update(id: string, updateUserDto: UpdateUserDto, actor: AuthenticatedUser) {
    const member = await this.findMembership(id, actor.organizationId);
    this.assertCanManage(member.role, actor);

    // The edit form sends every field, so only act on the ones that really change.
    const { role, email, ...account } = updateUserDto;
    const newEmail = email && email !== member.user?.email ? email : undefined;
    const newRole = role && role !== member.role ? role : undefined;
    const accountChanges = Object.fromEntries(
      Object.entries(account).filter(
        ([key, value]) => value !== undefined && value !== member.user?.[key as keyof typeof account],
      ),
    ) as typeof account;

    if (id === actor.id && (newRole || accountChanges.status)) {
      throw new ForbiddenException('You cannot change your own role or status');
    }
    if (newRole === 'OWNER' && actor.role !== 'OWNER') {
      throw new ForbiddenException('Only an owner can make someone an owner');
    }

    // Whoever controls the address can reset the password, so nobody else may change it
    if (newEmail && id !== actor.id) {
      throw new ForbiddenException('Only the person themselves can change their email address');
    }
    if (Object.keys(accountChanges).length > 0) await this.assertCanEditAccount(id, actor);
    if (newEmail) {
      if (await this.prisma.user.findUnique({ where: { email: newEmail }, select: { id: true } })) {
        throw new ConflictException('Email already exists');
      }
      await this.authService.requestEmailChange(id, newEmail);
    }

    // Role belongs to the membership; everything else belongs to the account.
    const [user] = await this.prisma.$transaction([
      this.prisma.user.update({ where: { id }, data: accountChanges, select: USER_SELECT }),
      ...(newRole
        ? [this.prisma.organizationMember.update({ where: { id: member.id }, data: { role: newRole } })]
        : []),
    ]);
    return { ...user, role: newRole ?? member.role, pendingEmail: newEmail };
  }

  /** Removes the user from the active organization. Their account is kept. */
  async remove(id: string, actor: AuthenticatedUser) {
    const member = await this.findMembership(id, actor.organizationId);
    this.assertCanManage(member.role, actor);
    if (id === actor.id) {
      throw new ForbiddenException('You cannot remove yourself from the organization');
    }

    await removeMembership(this.prisma, { id: member.id, userId: id, organizationId: actor.organizationId! });
    return { id };
  }

  private async findMembership(userId: string, organizationId?: string) {
    // Without this check Prisma would ignore an undefined organizationId filter.
    if (!organizationId) throw new NotFoundException('User not found');

    const member = await this.prisma.organizationMember.findFirst({
      where: { userId, organizationId },
      select: { id: true, role: true, user: { select: USER_SELECT } },
    });
    if (!member) throw new NotFoundException('User not found');
    return member;
  }

  private async assertCanEditAccount(id: string, actor: AuthenticatedUser) {
    // Name and status belong to the account, not to one organization, so an
    // admin must not change them for someone who also belongs to another organization.
    if (id !== actor.id) {
      const otherMemberships = await this.prisma.organizationMember.count({
        where: { userId: id, organizationId: { not: actor.organizationId } },
      });
      if (otherMemberships > 0) {
        throw new ForbiddenException(
          'This user also belongs to another organization, so only their role can be changed here',
        );
      }
    }
  }

  private assertCanManage(targetRole: string, actor: AuthenticatedUser) {
    if (targetRole === 'OWNER' && actor.role !== 'OWNER') {
      throw new ForbiddenException('Only an owner can manage another owner');
    }
  }
}
