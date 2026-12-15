import { Injectable, NotFoundException } from '@nestjs/common';
import { DealStage, Prisma } from '@prisma/client';
import { dealOut, publicUserSelect } from '../common/mappers';
import { assertCanAccessAssigned, dealScope, resolveAssignee } from '../common/ownership';
import { pageArgs, sortArgs, toPaginated } from '../common/pagination.dto';
import {
  assertAssigneeExists,
  assertCompanyLinkable,
  assertContactLinkable,
  assertLeadLinkable,
} from '../common/references';
import { AuthUser } from '../common/types';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDealDto, ListDealsQueryDto, UpdateDealDto } from './deals.dto';

const dealInclude = {
  lead: true,
  company: true,
  contact: true,
  assignedTo: { select: publicUserSelect },
} satisfies Prisma.DealInclude;

@Injectable()
export class DealsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(user: AuthUser, query: ListDealsQueryDto) {
    const and: Prisma.DealWhereInput[] = [];
    if (query.assignedToId) and.push({ assignedToId: query.assignedToId });
    if (query.leadId) and.push({ leadId: query.leadId });
    if (query.companyId) and.push({ companyId: query.companyId });
    if (query.contactId) and.push({ contactId: query.contactId });
    if (query.search) {
      and.push({
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { company: { name: { contains: query.search, mode: 'insensitive' } } },
          { lead: { name: { contains: query.search, mode: 'insensitive' } } },
        ],
      });
    }
    const where: Prisma.DealWhereInput = {
      ...dealScope(user),
      archived: query.archived ?? false,
      ...(query.stage ? { stage: query.stage } : {}),
      ...(and.length ? { AND: and } : {}),
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.deal.findMany({
        where,
        include: dealInclude,
        orderBy: sortArgs(query, ['createdAt', 'updatedAt', 'title', 'value', 'expectedCloseDate']),
        ...pageArgs(query),
      }),
      this.prisma.deal.count({ where }),
    ]);
    return toPaginated(data.map(dealOut), total, query);
  }

  async get(user: AuthUser, id: string) {
    const deal = await this.prisma.deal.findUnique({
      where: { id },
      include: {
        ...dealInclude,
        stageHistory: {
          orderBy: { createdAt: 'asc' },
          include: { changedBy: { select: publicUserSelect } },
        },
        tasks: {
          orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
          include: { assignedTo: { select: publicUserSelect } },
        },
        activities: {
          orderBy: { occurredAt: 'desc' },
          include: { createdBy: { select: publicUserSelect } },
        },
      },
    });
    if (!deal) throw new NotFoundException('Deal not found');
    assertCanAccessAssigned(user, deal.assignedToId, 'deal');
    return dealOut(deal);
  }

  async create(user: AuthUser, dto: CreateDealDto) {
    const assignedToId = resolveAssignee(user, dto.assignedToId, null);
    await this.assertLinks(user, dto, assignedToId);
    const stage = dto.stage ?? DealStage.NEW_OPPORTUNITY;
    // Deal + initial stage-history row are written atomically.
    const deal = await this.prisma.$transaction(async (tx) => {
      const created = await tx.deal.create({
        data: {
          title: dto.title.trim(),
          value: dto.value ?? 0,
          expectedCloseDate: dto.expectedCloseDate ? new Date(dto.expectedCloseDate) : undefined,
          stage,
          assignedToId,
          leadId: dto.leadId,
          companyId: dto.companyId,
          contactId: dto.contactId,
          notes: dto.notes,
        },
        include: dealInclude,
      });
      await tx.dealStageHistory.create({
        data: { dealId: created.id, fromStage: null, toStage: stage, changedById: user.id },
      });
      return created;
    });
    return dealOut(deal);
  }

  async update(user: AuthUser, id: string, dto: UpdateDealDto) {
    const existing = await this.prisma.deal.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Deal not found');
    assertCanAccessAssigned(user, existing.assignedToId, 'deal');

    const assignedToId =
      dto.assignedToId === undefined
        ? existing.assignedToId
        : resolveAssignee(user, dto.assignedToId, existing.assignedToId);
    await this.assertLinks(user, dto, assignedToId);

    const stageChanged = dto.stage !== undefined && dto.stage !== existing.stage;
    // Stage change + history row are written atomically.
    const deal = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.deal.update({
        where: { id },
        data: {
          title: dto.title?.trim(),
          value: dto.value,
          expectedCloseDate:
            dto.expectedCloseDate !== undefined ? new Date(dto.expectedCloseDate) : undefined,
          stage: dto.stage,
          assignedToId,
          leadId: dto.leadId,
          companyId: dto.companyId,
          contactId: dto.contactId,
          notes: dto.notes,
          ...(dto.archived !== undefined
            ? { archived: dto.archived, archivedAt: dto.archived ? new Date() : null }
            : {}),
        },
        include: dealInclude,
      });
      if (stageChanged) {
        await tx.dealStageHistory.create({
          data: {
            dealId: id,
            fromStage: existing.stage,
            toStage: dto.stage as DealStage,
            changedById: user.id,
          },
        });
      }
      return updated;
    });
    return dealOut(deal);
  }

  async archive(user: AuthUser, id: string, archived: boolean) {
    const existing = await this.prisma.deal.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Deal not found');
    assertCanAccessAssigned(user, existing.assignedToId, 'deal');
    const deal = await this.prisma.deal.update({
      where: { id },
      data: { archived, archivedAt: archived ? new Date() : null },
      include: dealInclude,
    });
    return dealOut(deal);
  }

  async remove(user: AuthUser, id: string) {
    const existing = await this.prisma.deal.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Deal not found');
    assertCanAccessAssigned(user, existing.assignedToId, 'deal');
    await this.prisma.deal.delete({ where: { id } });
    return { message: 'Deal deleted' };
  }

  private async assertLinks(
    user: AuthUser,
    dto: CreateDealDto | UpdateDealDto,
    assignedToId: string | null,
  ): Promise<void> {
    await assertAssigneeExists(this.prisma, assignedToId);
    if (dto.leadId !== undefined) await assertLeadLinkable(this.prisma, user, dto.leadId);
    if (dto.companyId !== undefined) await assertCompanyLinkable(this.prisma, user, dto.companyId);
    if (dto.contactId !== undefined) await assertContactLinkable(this.prisma, user, dto.contactId);
  }
}
