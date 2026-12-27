import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service.js';

/** Work can only be assigned to someone in the same organization. */
export async function assertAssigneeInOrganization(prisma: PrismaService, userId: unknown, organizationId: string) {
  const member = typeof userId === 'string'
    && await prisma.organizationMember.findFirst({ where: { userId, organizationId } });
  if (!member) throw new NotFoundException('Assignee not found in this organization');
}

/** Deletes a membership and unassigns that person's work in the organization, all or nothing. */
export async function removeMembership(
  prisma: PrismaService,
  member: { id: string; userId: string | null; organizationId: string },
) {
  const { id, userId, organizationId } = member;
  await prisma.$transaction([
    // A pending invite has no user yet, so there is nothing to unassign
    ...(userId
      ? [
          prisma.ticket.updateMany({ where: { assigneeId: userId, project: { organizationId } }, data: { assigneeId: null } }),
          prisma.project.updateMany({ where: { assigneeId: userId, organizationId }, data: { assigneeId: null } }),
        ]
      : []),
    prisma.organizationMember.delete({ where: { id } }),
  ]);
}
