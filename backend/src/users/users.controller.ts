import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../common/decorators';
import { JwtAuthGuard, RolesGuard } from '../common/guards';
import { AuthUser } from '../common/types';
import { CreateUserDto, ListUsersQueryDto, UpdateUserDto } from './users.dto';
import { UsersService } from './users.service';

/** User management is ADMIN-only. */
@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Post()
  @ApiOperation({ summary: 'Create a user (admin only)' })
  create(@Body() dto: CreateUserDto) {
    return this.users.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List users, paginated { data, total, page, pageSize } (admin only)' })
  list(@Query() query: ListUsersQueryDto) {
    return this.users.list(query);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.users.get(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.users.update(id, dto);
  }

  @Patch(':id/activate')
  @ApiOperation({ summary: 'Activate a user (admin only)' })
  activate(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return this.users.setActive(actor, id, true);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a user (admin only, cannot delete yourself)' })
  remove(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return this.users.remove(actor, id);
  }

  @Patch(':id/deactivate')
  @ApiOperation({ summary: 'Deactivate a user; they can no longer log in (admin only)' })
  deactivate(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return this.users.setActive(actor, id, false);
  }
}
