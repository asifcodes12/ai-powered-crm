import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, TaskStatus } from '@prisma/client';
import { publicUserSelect } from '../common/mappers';
import { assertCanAccessAssigned, resolveAssignee, taskScope } from '../common/ownership';
import { pageArgs, sortArgs, toPaginated } from '../common/pagination.dto';
import {
  assertAssigneeExists,
  assertContactLinkable,
  assertDealLinkable,
  assertLeadLinkable,
} from '../common/references';
import { AuthUser } from '../common/types';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTaskDto, ListTasksQueryDto, UpdateTaskDto } from './tasks.dto';

const taskInclude = {
  lead: true,
  contact: true,
  deal: true,
  assignedTo: { select: publicUserSelect },
} satisfies Prisma.TaskInclude;

const OPEN_STATUSES: TaskStatus[] = [TaskStatus.PENDING];

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  async list(user: AuthUser, query: ListTasksQueryDto) {
    const now = new Date();
    const and: Prisma.TaskWhereInput[] = [];
    if (query.assignedToId) and.push({ assignedToId: query.assignedToId });
    if (query.leadId) and.push({ leadId: query.leadId });
    if (query.contactId) and.push({ contactId: query.contactId });
    if (query.dealId) and.push({ dealId: query.dealId });
    if (query.upcoming) and.push({ status: { in: OPEN_STATUSES }, dueDate: { gte: now } });
    if (query.overdue) and.push({ status: { in: OPEN_STATUSES }, dueDate: { lt: now } });
    if (query.search) {
      and.push({
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { description: { contains: query.search, mode: 'insensitive' } },
        ],
      });
    }
    const where: Prisma.TaskWhereInput = {
      ...taskScope(user),
      ...(query.status ? { status: query.status } : {}),
      ...(and.length ? { AND: and } : {}),
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.task.findMany({
        where,
        include: taskInclude,
        orderBy: sortArgs(query, ['createdAt', 'updatedAt', 'dueDate', 'title', 'priority'], 'dueDate'),
        ...pageArgs(query),
      }),
      this.prisma.task.count({ where }),
    ]);
    return toPaginated(data, total, query);
  }

  async get(user: AuthUser, id: string) {
    const task = await this.prisma.task.findUnique({ where: { id }, include: taskInclude });
    if (!task) throw new NotFoundException('Task not found');
    assertCanAccessAssigned(user, task.assignedToId, 'task');
    return task;
  }

  async create(user: AuthUser, dto: CreateTaskDto) {
    const assignedToId = resolveAssignee(user, dto.assignedToId, null);
    await this.assertLinks(user, dto, assignedToId);
    return this.prisma.task.create({
      data: {
        title: dto.title.trim(),
        description: dto.description,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
        status: dto.status,
        priority: dto.priority,
        assignedToId,
        leadId: dto.leadId,
        contactId: dto.contactId,
        dealId: dto.dealId,
        completedAt: dto.status === TaskStatus.COMPLETED ? new Date() : undefined,
      },
      include: taskInclude,
    });
  }

  async update(user: AuthUser, id: string, dto: UpdateTaskDto) {
    const existing = await this.prisma.task.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Task not found');
    assertCanAccessAssigned(user, existing.assignedToId, 'task');
    const assignedToId =
      dto.assignedToId === undefined
        ? existing.assignedToId
        : resolveAssignee(user, dto.assignedToId, existing.assignedToId);
    await this.assertLinks(user, dto, assignedToId);
    return this.prisma.task.update({
      where: { id },
      data: {
        title: dto.title?.trim(),
        description: dto.description,
        dueDate: dto.dueDate !== undefined ? new Date(dto.dueDate) : undefined,
        status: dto.status,
        priority: dto.priority,
        assignedToId,
        leadId: dto.leadId,
        contactId: dto.contactId,
        dealId: dto.dealId,
        ...(dto.status !== undefined
          ? { completedAt: dto.status === TaskStatus.COMPLETED ? new Date() : null }
          : {}),
      },
      include: taskInclude,
    });
  }

  async remove(user: AuthUser, id: string) {
    const existing = await this.prisma.task.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Task not found');
    assertCanAccessAssigned(user, existing.assignedToId, 'task');
    await this.prisma.task.delete({ where: { id } });
    return { message: 'Task deleted' };
  }

  private async assertLinks(
    user: AuthUser,
    dto: CreateTaskDto | UpdateTaskDto,
    assignedToId: string | null,
  ): Promise<void> {
    await assertAssigneeExists(this.prisma, assignedToId);
    if (dto.leadId !== undefined) await assertLeadLinkable(this.prisma, user, dto.leadId);
    if (dto.contactId !== undefined) await assertContactLinkable(this.prisma, user, dto.contactId);
    if (dto.dealId !== undefined) await assertDealLinkable(this.prisma, user, dto.dealId);
  }
}
