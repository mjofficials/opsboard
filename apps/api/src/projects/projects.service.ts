import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { BillingService } from '../billing/billing.service.js';
import { CreateProjectDto } from './dto/create-project.dto.js';
import { UpdateProjectDto } from './dto/update-project.dto.js';
import { assertAssigneeInOrganization } from '../users/membership.js';
import { PUBLIC_USER_SELECT } from '../users/user-select.js';

const WITH_ASSIGNEE = { assignee: { select: PUBLIC_USER_SELECT } } as const;

@Injectable()
export class ProjectsService {
  constructor(
    private prisma: PrismaService,
    private billingService: BillingService,
  ) {}

  async create(createProjectDto: CreateProjectDto, userId: string, organizationId: string) {
    if (createProjectDto.assigneeId) {
      await assertAssigneeInOrganization(this.prisma, createProjectDto.assigneeId, organizationId);
    }

    await this.billingService.assertCanAddProject(organizationId);

    return this.prisma.project.create({
      data: {
        ...createProjectDto,
        organizationId: organizationId,
        createdBy: userId,
      },
    });
  }

  async findAll(organizationId: string) {
    return this.prisma.project.findMany({
      where: { organizationId },
      include: WITH_ASSIGNEE,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, organizationId: string) {
    const project = await this.prisma.project.findFirst({
      where: { id, organizationId },
      include: WITH_ASSIGNEE,
    });
    
    if (!project) {
      throw new NotFoundException(`Project with ID ${id} not found`);
    }
    
    return project;
  }

  async update(id: string, updateProjectDto: UpdateProjectDto, organizationId: string) {
    // Check if it exists and belongs to the org first
    const project = await this.findOne(id, organizationId);
    const { assigneeId } = updateProjectDto;
    if (assigneeId && assigneeId !== project.assigneeId) {
      await assertAssigneeInOrganization(this.prisma, assigneeId, organizationId);
    }

    return this.prisma.project.update({
      where: { id },
      data: { ...updateProjectDto, organizationId }, // a project cannot change organization
      include: WITH_ASSIGNEE,
    });
  }

  async remove(id: string, organizationId: string) {
    // Check if it exists and belongs to the org first
    await this.findOne(id, organizationId);
    
    return this.prisma.project.delete({
      where: { id },
    });
  }
}
