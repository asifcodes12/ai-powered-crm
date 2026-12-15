import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators';
import { JwtAuthGuard } from '../common/guards';
import { AuthUser } from '../common/types';
import { CreateDealDto, ListDealsQueryDto, UpdateDealDto } from './deals.dto';
import { DealsService } from './deals.service';

@ApiTags('Deals')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('deals')
export class DealsController {
  constructor(private readonly deals: DealsService) {}

  @Post()
  @ApiOperation({ summary: 'Create deal (writes initial stage-history entry)' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateDealDto) {
    return this.deals.create(user, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List deals (paginated; filter stage/owner/lead/company/contact)' })
  list(@CurrentUser() user: AuthUser, @Query() query: ListDealsQueryDto) {
    return this.deals.list(user, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Deal detail with stageHistory, tasks and activities' })
  get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.deals.get(user, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update deal (stage change writes stage-history entry)' })
  update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateDealDto) {
    return this.deals.update(user, id, dto);
  }

  @Patch(':id/archive')
  archive(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.deals.archive(user, id, true);
  }

  @Patch(':id/unarchive')
  unarchive(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.deals.archive(user, id, false);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.deals.remove(user, id);
  }
}
