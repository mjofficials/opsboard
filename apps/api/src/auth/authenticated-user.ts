import type { Role } from '@prisma/client';

/** Shape of `req.user`, as returned by JwtStrategy.validate. */
export interface AuthenticatedUser {
  id: string;
  email: string;
  /** False after a change of address, until the new one is confirmed. */
  emailVerified: boolean;
  name: string;
  role?: Role;
  organizationId?: string;
  organizations: { organizationId: string; role: Role }[];
}
