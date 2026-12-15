import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { dealOut, publicUserSelect } from '../common/mappers';
import { companyScope, dealScope, isAdmin, leadScope } from '../common/ownership';
import { pageArgs, sortArgs, toPaginated } from '../common/pagination.dto';
import { AuthUser } from '../common/types';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCompanyDto, ListCompaniesQueryDto, UpdateCompanyDto } from './companies.dto';

@Injectable()
export class CompaniesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(user: AuthUser, query: ListCompaniesQueryDto) {
    const where: Prisma.CompanyWhereInput = {
      ...companyScope(user),
      ...(query.search
        ? {
            AND: [
              {
                OR: [
                  { name: { contains: query.search, mode: 'insensitive' as const } },
                  { industry: { contains: query.search, mode: 'insensitive' as const } },
                  { email: { contains: query.search, mode: 'insensitive' as const } },
                ],
              },
            ],
          }
        : {}),
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.company.findMany({
        where,
        include: { _count: { select: { contacts: true, leads: true, deals: true } } },
        orderBy: sortArgs(query, ['createdAt', 'updatedAt', 'name']),
        ...pageArgs(query),
      }),
      this.prisma.company.count({ where }),
    ]);
    return toPaginated(data, total, query);
  }

  /** Loads a company and enforces visibility (admin, creator, or related assigned work). */
  private async findVisible(user: AuthUser, id: string) {
    const company = await this.prisma.company.findUnique({ where: { id } });
    if (!company) throw new NotFoundException('Company not found');
    if (!isAdmin(user)) {
      const visible = await this.prisma.company.findFirst({
        where: { id, ...companyScope(user) },
      });
      if (!visible) throw new ForbiddenException('You do not have access to this company');
    }
    return company;
  }

  async get(user: AuthUser, id: string) {
    const company = await this.findVisible(user, id);
    const [contacts, leads, deals] = await this.prisma.$transaction([
      this.prisma.contact.findMany({
        where: { companyId: id },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.lead.findMany({
        where: { companyId: id, ...leadScope(user) },
        include: { assignedTo: { select: publicUserSelect } },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.deal.findMany({
        where: { companyId: id, ...dealScope(user) },
        include: { assignedTo: { select: publicUserSelect } },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    return { ...company, contacts, leads, deals: deals.map(dealOut) };
  }

  async create(user: AuthUser, dto: CreateCompanyDto) {
    return this.prisma.company.create({
      data: { ...dto, name: dto.name.trim(), createdById: user.id },
    });
  }

  async update(user: AuthUser, id: string, dto: UpdateCompanyDto) {
    const company = await this.findVisible(user, id);
    this.assertCanModify(user, company.createdById);
    return this.prisma.company.update({
      where: { id },
      data: { ...dto, ...(dto.name ? { name: dto.name.trim() } : {}) },
    });
  }

  async remove(user: AuthUser, id: string) {
    const company = await this.findVisible(user, id);
    this.assertCanModify(user, company.createdById);
    await this.prisma.company.delete({ where: { id } });
    return { message: 'Company deleted' };
  }

  /** Reps may view related companies but only modify ones they created. */
  private assertCanModify(user: AuthUser, createdById: string | null): void {
    if (!isAdmin(user) && createdById !== user.id) {
      throw new ForbiddenException('Only an admin or the creator can modify this company');
    }
  }
}
