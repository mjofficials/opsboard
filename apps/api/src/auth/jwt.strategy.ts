import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private prisma: PrismaService,
    private configService: ConfigService
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (request: Request) => {
          let data = request?.cookies['access_token'];
          if (!data) {
            return null;
          }
          return data;
        },
      ]),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
      passReqToCallback: true,
    });
  }

  async validate(request: Request, payload: any) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: { 
        memberships: {
          include: {
            organization: true
          },
          orderBy: { createdAt: 'asc' }
        }
      }
    });
    // Tokens from before session versions existed count as version 0
    const isCurrentSession = (payload.sessionVersion ?? 0) === user?.sessionVersion;
    // Also ends existing sessions once an account is suspended or deactivated
    if (!user || !isCurrentSession || user.status !== 'ACTIVE') {
      throw new UnauthorizedException();
    }
    
    // The web app sends the organization selected in the sidebar. Falling back to
    // another organization when it is not valid could write data to the wrong one.
    const requestedOrgId = request.headers['x-tenant-id'];
    const activeMembership = requestedOrgId
      ? user.memberships.find(membership => membership.organizationId === requestedOrgId)
      : user.memberships[0];
    if (requestedOrgId && !activeMembership) {
      throw new ForbiddenException('You are not a member of this organization');
    }

    return {
      id: user.id,
      email: user.email,
      emailVerified: !!user.emailVerifiedAt,
      name: user.name,
      role: activeMembership?.role,
      organizationId: activeMembership?.organizationId,
      organizations: user.memberships.map(membership => ({
        organizationId: membership.organizationId,
        role: membership.role,
        organizations: {
          name: membership.organization.name,
          logo_path: membership.organization.logoPath
        }
      }))
    };
  }
}
