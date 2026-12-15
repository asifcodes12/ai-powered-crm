import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Paginated } from './types';

export class PaginationQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize: number = 20;

  @ApiPropertyOptional({ description: 'Free-text search (fields depend on resource)' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'Sort field (whitelisted per resource)' })
  @IsOptional()
  @IsString()
  sortBy?: string;

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'desc' })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.toLowerCase() : value))
  @IsIn(['asc', 'desc'])
  sortOrder: 'asc' | 'desc' = 'desc';
}

export function pageArgs(dto: PaginationQueryDto): { skip: number; take: number } {
  const page = dto.page ?? 1;
  const pageSize = dto.pageSize ?? 20;
  return { skip: (page - 1) * pageSize, take: pageSize };
}

export function toPaginated<T>(data: T[], total: number, dto: PaginationQueryDto): Paginated<T> {
  return { data, total, page: dto.page ?? 1, pageSize: dto.pageSize ?? 20 };
}

/** Whitelisted sort: unknown fields fall back to createdAt. */
export function sortArgs(
  dto: PaginationQueryDto,
  allowed: string[],
  fallback = 'createdAt',
): Record<string, 'asc' | 'desc'> {
  const field = dto.sortBy && allowed.includes(dto.sortBy) ? dto.sortBy : fallback;
  return { [field]: dto.sortOrder ?? 'desc' };
}

/** Parses 'true'/'false' query strings into booleans for DTO fields. */
export const toBoolean = ({ value }: { value: unknown }): unknown => {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
};
