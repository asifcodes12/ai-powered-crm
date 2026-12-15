import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { publicUserSelect } from '../common/mappers';
import { activityScope, isAdmin } from '../common/ownership';
import { pageArgs, sortArgs, toPaginated } from '../common/pagination.dto';
import {
  assertContactLinkable,
  assertDealLinkable,
  assertLeadLinkable,
} from '../common/references';
import { AuthUser } from '../common/types';
import { PrismaService } from '../prisma/prisma.service';
import { CreateActivityDto, ListActivitiesQueryDto } from './activities.dto';

const activityInclude = {
  lead: true,
  deal: true,
  contact: true,
  createdBy: { select: publicUserSelect },
} satisfies Prisma.ActivityInclude;

@Injectable()
export class ActivitiesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(user: AuthUser, query: ListActivitiesQueryDto) {
    const and: Prisma.ActivityWhereInput[] = [];
    if (query.leadId) and.push({ leadId: query.leadId });
    if (query.dealId) and.push({ dealId: query.dealId });
    if (query.contactId) and.push({ contactId: query.contactId });
    if (query.search) {
      and.push({
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { description: { contains: query.search, mode: 'insensitive' } },
        ],
      });
    }
    const where: Prisma.ActivityWhereInput = {
      ...activityScope(user),
      ...(query.type ? { type: query.type } : {}),
      ...(and.length ? { AND: and } : {}),
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.activity.findMany({
        where,
        include: activityInclude,
        orderBy: sortArgs(query, ['occurredAt', 'createdAt'], 'occurredAt'),
        ...pageArgs(query),
      }),
      this.prisma.activity.count({ where }),
    ]);
    return toPaginated(data, total, query);
  }

  async get(user: AuthUser, id: string) {
    const activity = await this.prisma.activity.findUnique({
      where: { id },
      include: activityInclude,
    });
    if (!activity) throw new NotFoundException('Activity not found');
    if (!isAdmin(user)) {
      const visible = await this.prisma.activity.findFirst({
        where: { id, ...activityScope(user) },
      });
      if (!visible) throw new ForbiddenException('You do not have access to this activity');
    }
    return activity;
  }

  async create(user: AuthUser, dto: CreateActivityDto) {
    if (!dto.leadId && !dto.dealId && !dto.contactId) {
      throw new BadRequestException(
        'An activity must be linked to at least one of leadId, dealId or contactId',
      );
    }
    await assertLeadLinkable(this.prisma, user, dto.leadId);
    await assertDealLinkable(this.prisma, user, dto.dealId);
    await assertContactLinkable(this.prisma, user, dto.contactId);
    return this.prisma.activity.create({
      data: {
        type: dto.type,
        title: dto.title,
        description: dto.description.trim(),
        leadId: dto.leadId,
        dealId: dto.dealId,
        contactId: dto.contactId,
        occurredAt: dto.occurredAt ? new Date(dto.occurredAt) : undefined,
        createdById: user.id,
      },
      include: activityInclude,
    });
  }

  async remove(user: AuthUser, id: string) {
    const activity = await this.get(user, id);
    if (!isAdmin(user) && activity.createdById !== user.id) {
      throw new ForbiddenException('Only an admin or the creator can delete this activity');
    }
    await this.prisma.activity.delete({ where: { id } });
    return { message: 'Activity deleted' };
  }
}
