import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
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
  constructor(private readonly prisma: PrismaService) {}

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

    if (id === actor.id && updateUserDto.status && updateUserDto.status !== member.user?.status) {
      throw new ForbiddenException('You cannot change your own status');
    }

    // Name, email and status belong to the account, not to one organization, so an
    // admin must not change them for someone who also belongs to another organization.
    if (id !== actor.id) {
      const otherMemberships = await this.prisma.organizationMember.count({
        where: { userId: id, organizationId: { not: actor.organizationId } },
      });
      if (otherMemberships > 0) {
        throw new ForbiddenException('This user also belongs to another organization and cannot be edited here');
      }
    }

    return this.prisma.user.update({
      where: { id },
      data: updateUserDto,
      select: USER_SELECT,
    });
  }

  /** Removes the user from the active organization. Their account is kept. */
  async remove(id: string, actor: AuthenticatedUser) {
    const member = await this.findMembership(id, actor.organizationId);
    this.assertCanManage(member.role, actor);
    if (id === actor.id) {
      throw new ForbiddenException('You cannot remove yourself from the organization');
    }

    await this.prisma.organizationMember.delete({ where: { id: member.id } });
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

  private assertCanManage(targetRole: string, actor: AuthenticatedUser) {
    if (targetRole === 'OWNER' && actor.role !== 'OWNER') {
      throw new ForbiddenException('Only an owner can manage another owner');
    }
  }
}
