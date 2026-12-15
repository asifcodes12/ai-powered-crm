import { Injectable, NotFoundException } from '@nestjs/common';
import { LeadStatus, Prisma } from '@prisma/client';
import { dealOut, publicUserSelect } from '../common/mappers';
import {
  assertCanAccessAssigned,
  leadScope,
  resolveAssignee,
} from '../common/ownership';
import { pageArgs, sortArgs, toPaginated } from '../common/pagination.dto';
import {
  assertAssigneeExists,
  assertCompanyLinkable,
  assertContactLinkable,
} from '../common/references';
import { AuthUser } from '../common/types';
import { PrismaService } from '../prisma/prisma.service';
import { CreateLeadDto, ListLeadsQueryDto, UpdateLeadDto } from './leads.dto';

const leadInclude = {
  company: true,
  contact: true,
  assignedTo: { select: publicUserSelect },
} satisfies Prisma.LeadInclude;

/** Automation: exactly one follow-up task per lead, ever, keyed in the DB. */
export const qualifiedAutomationKey = (leadId: string): string => `lead-qualified:${leadId}`;

@Injectable()
export class LeadsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(user: AuthUser, query: ListLeadsQueryDto) {
    const owner = query.assignedToId ?? query.ownerId;
    const where: Prisma.LeadWhereInput = {
      ...leadScope(user),
      archived: query.archived ?? false,
      ...(query.status ? { status: query.status } : {}),
      ...(query.source ? { source: query.source } : {}),
      ...(query.priority ? { priority: query.priority } : {}),
      // Owner filter ANDs with the ownership scope, so it can only narrow, never widen.
      ...(owner ? { AND: [{ assignedToId: owner }] } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { email: { contains: query.search, mode: 'insensitive' } },
              { companyName: { contains: query.search, mode: 'insensitive' } },
              { company: { name: { contains: query.search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.lead.findMany({
        where,
        include: leadInclude,
        orderBy: sortArgs(query, ['createdAt', 'updatedAt', 'name', 'email', 'priority', 'status']),
        ...pageArgs(query),
      }),
      this.prisma.lead.count({ where }),
    ]);
    return toPaginated(data, total, query);
  }

  async get(user: AuthUser, id: string) {
    const lead = await this.prisma.lead.findUnique({
      where: { id },
      include: {
        ...leadInclude,
        activities: {
          orderBy: { occurredAt: 'desc' },
          include: { createdBy: { select: publicUserSelect } },
        },
        deals: { orderBy: { createdAt: 'desc' } },
        tasks: {
          orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
          include: { assignedTo: { select: publicUserSelect } },
        },
      },
    });
    if (!lead) throw new NotFoundException('Lead not found');
    assertCanAccessAssigned(user, lead.assignedToId, 'lead');
    return { ...lead, deals: lead.deals.map(dealOut) };
  }

  /** Plain ownership-checked lead (used by AI module). */
  async getOwned(user: AuthUser, id: string) {
    return this.get(user, id);
  }

  async create(user: AuthUser, dto: CreateLeadDto) {
    const assignedToId = resolveAssignee(user, dto.assignedToId, null);
    await assertAssigneeExists(this.prisma, assignedToId);
    await assertCompanyLinkable(this.prisma, user, dto.companyId);
    await assertContactLinkable(this.prisma, user, dto.contactId);

    const status = dto.status ?? LeadStatus.NEW;
    return this.prisma.$transaction(async (tx) => {
      const lead = await tx.lead.create({
        data: {
          name: dto.name.trim(),
          email: dto.email.trim().toLowerCase(),
          phone: dto.phone,
          companyId: dto.companyId,
          companyName: dto.companyName,
          contactId: dto.contactId,
          source: dto.source,
          status,
          priority: dto.priority,
          assignedToId,
          notes: dto.notes,
        },
        include: leadInclude,
      });
      const automationTaskCreated =
        status === LeadStatus.QUALIFIED
          ? await this.ensureQualifiedFollowUp(tx, lead, user)
          : false;
      return { ...lead, automationTaskCreated };
    });
  }

  async update(user: AuthUser, id: string, dto: UpdateLeadDto) {
    const existing = await this.prisma.lead.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Lead not found');
    assertCanAccessAssigned(user, existing.assignedToId, 'lead');

    const assignedToId =
      dto.assignedToId === undefined
        ? existing.assignedToId
        : resolveAssignee(user, dto.assignedToId, existing.assignedToId);
    await assertAssigneeExists(this.prisma, assignedToId);
    if (dto.companyId !== undefined) await assertCompanyLinkable(this.prisma, user, dto.companyId);
    if (dto.contactId !== undefined) await assertContactLinkable(this.prisma, user, dto.contactId);

    const becomesQualified =
      dto.status === LeadStatus.QUALIFIED && existing.status !== LeadStatus.QUALIFIED;

    return this.prisma.$transaction(async (tx) => {
      const lead = await tx.lead.update({
        where: { id },
        data: {
          name: dto.name?.trim(),
          email: dto.email?.trim().toLowerCase(),
          phone: dto.phone,
          companyId: dto.companyId,
          companyName: dto.companyName,
          contactId: dto.contactId,
          source: dto.source,
          status: dto.status,
          priority: dto.priority,
          assignedToId,
          notes: dto.notes,
          ...(dto.archived !== undefined
            ? { archived: dto.archived, archivedAt: dto.archived ? new Date() : null }
            : {}),
        },
        include: leadInclude,
      });
      const automationTaskCreated = becomesQualified
        ? await this.ensureQualifiedFollowUp(tx, lead, user)
        : false;
      return { ...lead, automationTaskCreated };
    });
  }

  async archive(user: AuthUser, id: string, archived: boolean) {
    const existing = await this.prisma.lead.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Lead not found');
    assertCanAccessAssigned(user, existing.assignedToId, 'lead');
    return this.prisma.lead.update({
      where: { id },
      data: { archived, archivedAt: archived ? new Date() : null },
      include: leadInclude,
    });
  }

  async remove(user: AuthUser, id: string) {
    const existing = await this.prisma.lead.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Lead not found');
    assertCanAccessAssigned(user, existing.assignedToId, 'lead');
    await this.prisma.lead.delete({ where: { id } });
    return { message: 'Lead deleted' };
  }

  /**
   * Idempotent automation: upsert on the unique automationKey inside the same
   * transaction as the status change, so re-qualifying (or racing requests)
   * can never create a second follow-up task. Returns true only when created.
   */
  private async ensureQualifiedFollowUp(
    tx: Prisma.TransactionClient,
    lead: { id: string; name: string; assignedToId: string | null; contactId: string | null },
    actor: AuthUser,
  ): Promise<boolean> {
    const automationKey = qualifiedAutomationKey(lead.id);
    const already = await tx.task.findUnique({ where: { automationKey } });
    if (already) return false;
    const dueDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    await tx.task.upsert({
      where: { automationKey },
      update: {},
      create: {
        title: `Follow up with ${lead.name}`,
        description: `Automated follow-up: lead "${lead.name}" was marked QUALIFIED.`,
        dueDate,
        assignedToId: lead.assignedToId ?? actor.id,
        leadId: lead.id,
        contactId: lead.contactId,
        automationKey,
      },
    });
    return true;
  }
}
