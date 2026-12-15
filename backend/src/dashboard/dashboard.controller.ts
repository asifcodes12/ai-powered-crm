import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators';
import { JwtAuthGuard } from '../common/guards';
import { AuthUser } from '../common/types';
import { DashboardService } from './dashboard.service';
import { DashboardQueryDto } from './dashboard.dto';

@ApiTags('Dashboard')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get()
  @ApiOperation({
    summary: 'Dashboard metrics (DB-driven, role-scoped). Optional ?from=&to= ISO date range.',
  })
  get(@CurrentUser() user: AuthUser, @Query() query: DashboardQueryDto) {
    return this.dashboard.get(user, query);
  }
}
