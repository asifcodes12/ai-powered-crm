import { BadRequestException, Injectable } from '@nestjs/common';
import {
  DealStage,
  LeadSource,
  LeadStatus,
  Prisma,
  Role,
  TaskStatus,
} from '@prisma/client';
import {
  companyScope,
  contactScope,
  dealScope,
  isAdmin,
  leadScope,
  taskScope,
} from '../common/ownership';
import { AuthUser } from '../common/types';
import { PrismaService } from '../prisma/prisma.service';
import { DashboardQueryDto } from './dashboard.dto';

const OPEN_STAGES: DealStage[] = [
  DealStage.NEW_OPPORTUNITY,
  DealStage.IN_DISCUSSION,
  DealStage.PROPOSAL,
  DealStage.NEGOTIATION,
];
const OPEN_TASK_STATUSES: TaskStatus[] = [TaskStatus.PENDING];

function zeroFilled<T extends string>(values: readonly T[]): Record<T, number> {
  return Object.fromEntries(values.map((v) => [v, 0])) as Record<T, number>;
}

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * All metrics are computed from the database and scoped by ownership:
   * admins see the whole CRM, reps only their assigned work.
   * `from`/`to` filter leads-by-creation and won-deal value (by stage-history
   * transition into WON). Open pipeline and task counts are current snapshots.
   */
  async get(user: AuthUser, query: DashboardQueryDto) {
    const from = query.from ? new Date(query.from) : undefined;
    const to = query.to ? new Date(query.to) : undefined;
    if (from && to && from > to) {
      throw new BadRequestException('"from" must be before "to"');
    }
    const createdRange: Prisma.DateTimeFilter | undefined =
      from || to ? { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } : undefined;
    const now = new Date();
    const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const leadWhere: Prisma.LeadWhereInput = {
      ...leadScope(user),
      archived: false,
      ...(createdRange ? { createdAt: createdRange } : {}),
    };
    const dealWhere: Prisma.DealWhereInput = { ...dealScope(user), archived: false };
    const taskWhere: Prisma.TaskWhereInput = { ...taskScope(user) };

    const [
      totalLeads,
      leadsByStatusRows,
      leadsBySourceRows,
      totalCompanies,
      totalContacts,
      openDealsAgg,
      dealsByStageRows,
      pendingTasks,
      overdueTasks,
      upcomingTasks,
      tasksByStatusRows,
      wonHistory,
      perRep,
    ] = await Promise.all([
      this.prisma.lead.count({ where: leadWhere }),
      this.prisma.lead.groupBy({ by: ['status'], where: leadWhere, _count: { _all: true } }),
      this.prisma.lead.groupBy({ by: ['source'], where: leadWhere, _count: { _all: true } }),
      this.prisma.company.count({ where: companyScope(user) }),
      this.prisma.contact.count({ where: contactScope(user) }),
      this.prisma.deal.aggregate({
        where: { ...dealWhere, stage: { in: OPEN_STAGES } },
        _count: { _all: true },
        _sum: { value: true },
      }),
      this.prisma.deal.groupBy({ by: ['stage'], where: dealWhere, _count: { _all: true }, _sum: { value: true } }),
      this.prisma.task.count({ where: { ...taskWhere, status: { in: OPEN_TASK_STATUSES } } }),
      this.prisma.task.count({
        where: { ...taskWhere, status: { in: OPEN_TASK_STATUSES }, dueDate: { lt: now } },
      }),
      this.prisma.task.count({
        where: {
          ...taskWhere,
          status: { in: OPEN_TASK_STATUSES },
          dueDate: { gte: now, lte: in7Days },
        },
      }),
      this.prisma.task.groupBy({ by: ['status'], where: taskWhere, _count: { _all: true } }),
      // Won value in range, dated by the stage-history transition into WON.
      this.prisma.dealStageHistory.findMany({
        where: {
          toStage: DealStage.WON,
          ...(createdRange ? { createdAt: createdRange } : {}),
          deal: { ...dealWhere, stage: DealStage.WON },
        },
        select: { dealId: true, deal: { select: { value: true } } },
      }),
      this.perRep(user, createdRange, now),
    ]);

    const leadsByStatus = zeroFilled(Object.values(LeadStatus));
    for (const row of leadsByStatusRows) leadsByStatus[row.status] = row._count._all;
    const leadsBySource = zeroFilled(Object.values(LeadSource));
    for (const row of leadsBySourceRows) leadsBySource[row.source] = row._count._all;
    const dealsByStage = Object.fromEntries(
      Object.values(DealStage).map((s) => [s, { count: 0, value: 0 }]),
    ) as Record<DealStage, { count: number; value: number }>;
    for (const row of dealsByStageRows) {
      dealsByStage[row.stage] = { count: row._count._all, value: Number(row._sum.value ?? 0) };
    }
    const tasksByStatus = zeroFilled(Object.values(TaskStatus));
    for (const row of tasksByStatusRows) tasksByStatus[row.status] = row._count._all;

    const wonByDeal = new Map<string, number>();
    for (const h of wonHistory) wonByDeal.set(h.dealId, Number(h.deal.value));
    const wonValue = [...wonByDeal.values()].reduce((sum, v) => sum + v, 0);

    return {
      range: { from: from?.toISOString() ?? null, to: to?.toISOString() ?? null },
      totalLeads,
      leadsByStatus,
      leadsBySource,
      totalCompanies,
      totalContacts,
      openDeals: {
        count: openDealsAgg._count._all,
        pipelineValue: Number(openDealsAgg._sum.value ?? 0),
      },
      dealsByStage,
      wonDeals: { count: wonByDeal.size, value: wonValue },
      tasks: {
        pending: pendingTasks,
        overdue: overdueTasks,
        upcomingNext7Days: upcomingTasks,
        byStatus: tasksByStatus,
      },
      // Flat aliases for simple frontend cards.
      pendingTasks,
      overdueTasks,
      perRep,
    };
  }

  private async perRep(
    user: AuthUser,
    createdRange: Prisma.DateTimeFilter | undefined,
    now: Date,
  ) {
    const reps = await this.prisma.user.findMany({
      where: isAdmin(user)
        ? { role: Role.SALES_REPRESENTATIVE, isActive: true }
        : { id: user.id },
      select: { id: true, name: true, email: true },
      orderBy: { name: 'asc' },
    });
    if (reps.length === 0) return [];
    const repIds = reps.map((r) => r.id);

    const [leadRows, openDealRows, wonRows, pendingRows, overdueRows] = await Promise.all([
      this.prisma.lead.groupBy({
        by: ['assignedToId'],
        where: {
          assignedToId: { in: repIds },
          archived: false,
          ...(createdRange ? { createdAt: createdRange } : {}),
        },
        _count: { _all: true },
      }),
      this.prisma.deal.groupBy({
        by: ['assignedToId'],
        where: { assignedToId: { in: repIds }, archived: false, stage: { in: OPEN_STAGES } },
        _count: { _all: true },
        _sum: { value: true },
      }),
      this.prisma.dealStageHistory.findMany({
        where: {
          toStage: DealStage.WON,
          ...(createdRange ? { createdAt: createdRange } : {}),
          deal: { assignedToId: { in: repIds }, archived: false, stage: DealStage.WON },
        },
        select: { dealId: true, deal: { select: { value: true, assignedToId: true } } },
      }),
      this.prisma.task.groupBy({
        by: ['assignedToId'],
        where: { assignedToId: { in: repIds }, status: { in: OPEN_TASK_STATUSES } },
        _count: { _all: true },
      }),
      this.prisma.task.groupBy({
        by: ['assignedToId'],
        where: {
          assignedToId: { in: repIds },
          status: { in: OPEN_TASK_STATUSES },
          dueDate: { lt: now },
        },
        _count: { _all: true },
      }),
    ]);

    const countBy = (rows: { assignedToId: string | null; _count: { _all: number } }[]) =>
      new Map(rows.map((r) => [r.assignedToId, r._count._all]));
    const leadCounts = countBy(leadRows);
    const pendingCounts = countBy(pendingRows);
    const overdueCounts = countBy(overdueRows);
    const openByRep = new Map(
      openDealRows.map((r) => [
        r.assignedToId,
        { count: r._count._all, value: Number(r._sum.value ?? 0) },
      ]),
    );
    const wonByRep = new Map<string, Map<string, number>>();
    for (const h of wonRows) {
      const repId = h.deal.assignedToId;
      if (!repId) continue;
      if (!wonByRep.has(repId)) wonByRep.set(repId, new Map());
      wonByRep.get(repId)!.set(h.dealId, Number(h.deal.value));
    }

    return reps.map((rep) => {
      const won = wonByRep.get(rep.id);
      return {
        userId: rep.id,
        name: rep.name,
        email: rep.email,
        totalLeads: leadCounts.get(rep.id) ?? 0,
        openDeals: openByRep.get(rep.id)?.count ?? 0,
        pipelineValue: openByRep.get(rep.id)?.value ?? 0,
        wonDeals: won?.size ?? 0,
        wonValue: won ? [...won.values()].reduce((s, v) => s + v, 0) : 0,
        pendingTasks: pendingCounts.get(rep.id) ?? 0,
        overdueTasks: overdueCounts.get(rep.id) ?? 0,
      };
    });
  }
}
