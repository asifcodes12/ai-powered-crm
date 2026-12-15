import { Body, Controller, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators';
import { JwtAuthGuard } from '../common/guards';
import { AuthUser } from '../common/types';
import { AiService } from './ai.service';
import { LeadEmailDraftDto, LeadSummaryDto } from './ai.dto';

@ApiTags('AI')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('ai')
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Post('leads/:id/summary')
  @HttpCode(200)
  @ApiOperation({ summary: 'AI summary of a lead from CRM data only (Gemini, server-side)' })
  summary(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: LeadSummaryDto,
  ) {
    return this.ai.leadSummary(user, id, dto ?? {});
  }

  @Post('leads/:id/email-draft')
  @HttpCode(200)
  @ApiOperation({
    summary: 'AI email draft { subject, body } for a lead. Editable draft only — never sent.',
  })
  emailDraft(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: LeadEmailDraftDto,
  ) {
    return this.ai.leadEmailDraft(user, id, dto ?? {});
  }
}
