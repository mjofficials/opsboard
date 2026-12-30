import { Injectable, NotFoundException, BadRequestException, ForbiddenException, BadGatewayException } from '@nestjs/common';
import 'multer';
import { CreateOrganizationDto } from './dto/create-organization.dto.js';
import { UpdateOrganizationDto } from './dto/update-organization.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import WebSocket from 'ws';
import type { Role } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { SubscriptionsService } from '../billing/subscriptions.service.js';
import { detectImageType } from './image-type.js';


@Injectable()
export class OrganizationsService {
  private supabase: SupabaseClient;

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
    private subscriptionsService: SubscriptionsService,
  ) {
    const supabaseUrl = this.configService.get<string>('SUPABASE_URL') || '';
    const supabaseKey = this.configService.get<string>('SUPABASE_KEY') || '';
    
    if (supabaseUrl && supabaseKey) {
      // Only the origin: with a path such as /rest/v1, uploads would go to the wrong service
      this.supabase = createClient(new URL(supabaseUrl).origin, supabaseKey, {
        auth: {
          persistSession: false, // best practice for server-side
        },
        realtime: {
          transport: WebSocket as any,
        },
      });
    }
  }

  /**
   * Checks the caller's role in the organization being addressed, which is not
   * necessarily their active one (so RolesGuard cannot be used here).
   */
  assertAccess(user: AuthenticatedUser, organizationId: string, roles?: Role[]) {
    const membership = user.organizations.find(m => m.organizationId === organizationId);
    if (!membership) throw new NotFoundException('Organization not found');
    if (roles && !roles.includes(membership.role)) {
      throw new ForbiddenException('You do not have permission to manage this organization');
    }
  }

  async create(createOrganizationDto: CreateOrganizationDto, userId?: string, email?: string) {
    const org = await this.prisma.organization.create({
      data: createOrganizationDto,
    });

    if (userId) {
      await this.prisma.organizationMember.create({
        data: {
          userId,
          organizationId: org.id,
          role: 'OWNER',
          email: email || '',
          status: 'ACCEPTED',
        },
      });
    }

    return org;
  }

  async findOne(id: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id },
    });
    if (!org) throw new NotFoundException('Organization not found');
    return org;
  }

  async update(id: string, updateOrganizationDto: UpdateOrganizationDto) {
    await this.findOne(id); // Ensure it exists
    return this.prisma.organization.update({
      where: { id },
      data: updateOrganizationDto,
    });
  }

  async remove(id: string) {
    const { logoPath } = await this.findOne(id);
    await this.subscriptionsService.stopBeforeDeletion(id);
    if (logoPath) await this.deleteLogos(id);
    return this.prisma.organization.delete({
      where: { id },
    });
  }

  /** Every upload adds a new file, so there can be older logos as well as the current one. */
  private async deleteLogos(id: string) {
    if (!this.supabase) return;
    const files = this.supabase.storage.from('organizations');
    const failed = new BadGatewayException('The logo could not be deleted. Please try again.');

    const { data: found, error } = await files.list('avatars', { search: `${id}-`, limit: 1000 });
    if (error) throw failed;
    const paths = found.filter(({ name }) => name.startsWith(`${id}-`)).map(({ name }) => `avatars/${name}`);
    if (paths.length === 0) return;
    const { error: deletionError } = await files.remove(paths);
    if (deletionError) throw failed;
  }

  async uploadAvatar(id: string, file?: Express.Multer.File) {
    await this.findOne(id);

    const image = file && detectImageType(file.buffer);
    if (!image) throw new BadRequestException('The logo must be a PNG, JPEG, GIF or WebP image');

    if (!this.supabase) {
      throw new BadRequestException('Supabase credentials not configured');
    }

    const fileName = `${id}-${Date.now()}.${image.extension}`;
    const filePath = `avatars/${fileName}`;

    const { error } = await this.supabase.storage
      .from('organizations') // assuming bucket is 'organizations'
      .upload(filePath, file.buffer, {
        contentType: image.mimeType,
        upsert: true,
      });

    if (error) {
      throw new BadRequestException(error.message);
    }

    const { data: publicUrlData } = this.supabase.storage
      .from('organizations')
      .getPublicUrl(filePath);

    const logoUrl = publicUrlData.publicUrl;

    await this.update(id, { logoPath: logoUrl });

    return { url: logoUrl };
  }
}
