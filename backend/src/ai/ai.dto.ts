import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class LeadSummaryDto {
  @ApiPropertyOptional({ description: 'Optional extra instruction for the summary' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  instructions?: string;
}

export class LeadEmailDraftDto {
  @ApiPropertyOptional({
    description: 'Optional goal/tone for the draft, e.g. "follow up after demo, friendly"',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  instructions?: string;
}
