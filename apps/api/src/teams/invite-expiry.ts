import { GoneException } from '@nestjs/common';
import type { MemberStatus } from '@prisma/client';

export const INVITE_LIFETIME_DAYS = 7;

interface Invite {
  status: MemberStatus;
  inviteExpiresAt: Date | null;
}

export const newInviteExpiry = () => new Date(Date.now() + INVITE_LIFETIME_DAYS * 24 * 60 * 60 * 1000);

/** The status only changes to EXPIRED when the team is listed, so the date counts too. */
export const isInviteExpired = ({ status, inviteExpiresAt }: Invite) =>
  status === 'EXPIRED' || (status === 'PENDING' && !!inviteExpiresAt && inviteExpiresAt <= new Date());

export function assertInviteNotExpired(invite: Invite) {
  if (isInviteExpired(invite)) {
    throw new GoneException('This invitation has expired. Ask the organization to send you a new one.');
  }
}
