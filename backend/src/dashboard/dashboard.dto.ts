import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional } from 'class-validator';

export class DashboardQueryDto {
  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Range start. Applies to leads created and won-deal value. Omit for all time.',
  })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ format: 'date-time', description: 'Range end (inclusive)' })
  @IsOptional()
  @IsDateString()
  to?: string;
}
