import type { Role } from '@prisma/client';

/** Shape of `req.user`, as returned by JwtStrategy.validate. */
export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role?: Role;
  organizationId?: string;
  organizations: { organizationId: string; role: Role }[];
}
