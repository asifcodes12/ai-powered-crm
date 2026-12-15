import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { publicUser, publicUserSelect } from '../common/mappers';
import { pageArgs, sortArgs, toPaginated } from '../common/pagination.dto';
import { AuthUser } from '../common/types';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto, ListUsersQueryDto, UpdateUserDto } from './users.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateUserDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new ConflictException('A user with this email already exists');
    const user = await this.prisma.user.create({
      data: {
        name: dto.name.trim(),
        email,
        passwordHash: await bcrypt.hash(dto.password, 10),
        role: dto.role ?? Role.SALES_REPRESENTATIVE,
      },
      select: publicUserSelect,
    });
    return user;
  }

  async list(query: ListUsersQueryDto) {
    const where: Prisma.UserWhereInput = {
      ...(query.role ? { role: query.role } : {}),
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { email: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: publicUserSelect,
        orderBy: sortArgs(query, ['createdAt', 'name', 'email']),
        ...pageArgs(query),
      }),
      this.prisma.user.count({ where }),
    ]);
    return toPaginated(data, total, query);
  }

  async get(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: publicUserSelect });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async update(id: string, dto: UpdateUserDto) {
    await this.get(id);
    const data: Prisma.UserUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.role !== undefined) data.role = dto.role;
    if (dto.password !== undefined) data.passwordHash = await bcrypt.hash(dto.password, 10);
    if (dto.email !== undefined) {
      const email = dto.email.trim().toLowerCase();
      const clash = await this.prisma.user.findFirst({ where: { email, NOT: { id } } });
      if (clash) throw new ConflictException('A user with this email already exists');
      data.email = email;
    }
    const user = await this.prisma.user.update({
      where: { id },
      data,
      select: publicUserSelect,
    });
    return publicUser(user);
  }

  async setActive(actor: AuthUser, id: string, isActive: boolean) {
    if (actor.id === id && !isActive) {
      throw new BadRequestException('You cannot deactivate your own account');
    }
    await this.get(id);
    return this.prisma.user.update({
      where: { id },
      data: { isActive },
      select: publicUserSelect,
    });
  }

  async remove(actor: AuthUser, id: string) {
    if (actor.id === id) {
      throw new BadRequestException('You cannot delete your own account');
    }
    await this.get(id);
    await this.prisma.user.delete({ where: { id } });
    return { deleted: true, id };
  }
}
