import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { dealOut, publicUserSelect } from '../common/mappers';
import { contactScope, dealScope, isAdmin, leadScope, taskScope } from '../common/ownership';
import { pageArgs, sortArgs, toPaginated } from '../common/pagination.dto';
import { assertCompanyLinkable } from '../common/references';
import { AuthUser } from '../common/types';
import { PrismaService } from '../prisma/prisma.service';
import { CreateContactDto, ListContactsQueryDto, UpdateContactDto } from './contacts.dto';

@Injectable()
export class ContactsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(user: AuthUser, query: ListContactsQueryDto) {
    const where: Prisma.ContactWhereInput = {
      ...contactScope(user),
      ...(query.companyId ? { AND: [{ companyId: query.companyId }] } : {}),
      ...(query.search
        ? {
            AND: [
              ...(query.companyId ? [{ companyId: query.companyId }] : []),
              {
                OR: [
                  { name: { contains: query.search, mode: 'insensitive' as const } },
                  { email: { contains: query.search, mode: 'insensitive' as const } },
                  { company: { name: { contains: query.search, mode: 'insensitive' as const } } },
                ],
              },
            ],
          }
        : {}),
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.contact.findMany({
        where,
        include: { company: true },
        orderBy: sortArgs(query, ['createdAt', 'updatedAt', 'name', 'email']),
        ...pageArgs(query),
      }),
      this.prisma.contact.count({ where }),
    ]);
    return toPaginated(data, total, query);
  }

  private async findVisible(user: AuthUser, id: string) {
    const contact = await this.prisma.contact.findUnique({
      where: { id },
      include: { company: true },
    });
    if (!contact) throw new NotFoundException('Contact not found');
    if (!isAdmin(user)) {
      const visible = await this.prisma.contact.findFirst({
        where: { id, ...contactScope(user) },
      });
      if (!visible) throw new ForbiddenException('You do not have access to this contact');
    }
    return contact;
  }

  async get(user: AuthUser, id: string) {
    const contact = await this.findVisible(user, id);
    const [leads, deals, tasks, activities] = await this.prisma.$transaction([
      this.prisma.lead.findMany({
        where: { contactId: id, ...leadScope(user) },
        include: { assignedTo: { select: publicUserSelect } },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.deal.findMany({
        where: { contactId: id, ...dealScope(user) },
        include: { assignedTo: { select: publicUserSelect } },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.task.findMany({
        where: { contactId: id, ...taskScope(user) },
        include: { assignedTo: { select: publicUserSelect } },
        orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
      }),
      this.prisma.activity.findMany({
        where: { contactId: id },
        include: { createdBy: { select: publicUserSelect } },
        orderBy: { occurredAt: 'desc' },
      }),
    ]);
    return { ...contact, leads, deals: deals.map(dealOut), tasks, activities };
  }

  async create(user: AuthUser, dto: CreateContactDto) {
    await assertCompanyLinkable(this.prisma, user, dto.companyId);
    return this.prisma.contact.create({
      data: {
        ...dto,
        name: dto.name.trim(),
        email: dto.email?.trim().toLowerCase(),
        createdById: user.id,
      },
      include: { company: true },
    });
  }

  async update(user: AuthUser, id: string, dto: UpdateContactDto) {
    const contact = await this.findVisible(user, id);
    this.assertCanModify(user, contact.createdById);
    if (dto.companyId !== undefined) await assertCompanyLinkable(this.prisma, user, dto.companyId);
    return this.prisma.contact.update({
      where: { id },
      data: {
        ...dto,
        ...(dto.name ? { name: dto.name.trim() } : {}),
        ...(dto.email ? { email: dto.email.trim().toLowerCase() } : {}),
      },
      include: { company: true },
    });
  }

  async remove(user: AuthUser, id: string) {
    const contact = await this.findVisible(user, id);
    this.assertCanModify(user, contact.createdById);
    await this.prisma.contact.delete({ where: { id } });
    return { message: 'Contact deleted' };
  }

  private assertCanModify(user: AuthUser, createdById: string | null): void {
    if (!isAdmin(user) && createdById !== user.id) {
      throw new ForbiddenException('Only an admin or the creator can modify this contact');
    }
  }
}
