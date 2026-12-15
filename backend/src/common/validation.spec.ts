import { ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { LoginDto } from '../auth/auth.dto';
import { CreateDealDto } from '../deals/deals.dto';
import { CreateLeadDto, ListLeadsQueryDto } from '../leads/leads.dto';
import { CreateUserDto } from '../users/users.dto';
import { RolesGuard } from './guards';
import { PaginationQueryDto } from './pagination.dto';

async function errorsFor<T extends object>(cls: new () => T, payload: Record<string, unknown>) {
  const instance = plainToInstance(cls, payload);
  return validate(instance as object);
}

describe('DTO validation', () => {
  it('accepts a valid lead and rejects bad email / enum values', async () => {
    expect(await errorsFor(CreateLeadDto, { name: 'Alex', email: 'alex@acme.example' })).toHaveLength(0);
    const bad = await errorsFor(CreateLeadDto, { name: '', email: 'not-an-email', status: 'MAYBE' });
    const props = bad.map((e) => e.property);
    expect(props).toEqual(expect.arrayContaining(['name', 'email', 'status']));
  });

  it('rejects negative deal values and invalid dates', async () => {
    const bad = await errorsFor(CreateDealDto, {
      title: 'Deal',
      value: -10,
      expectedCloseDate: 'not-a-date',
    });
    expect(bad.map((e) => e.property)).toEqual(
      expect.arrayContaining(['value', 'expectedCloseDate']),
    );
  });

  it('enforces minimum password length for user creation', async () => {
    const bad = await errorsFor(CreateUserDto, {
      name: 'Rep',
      email: 'rep@crm.local',
      password: 'short',
    });
    expect(bad.map((e) => e.property)).toContain('password');
  });

  it('validates login payload shape', async () => {
    expect(await errorsFor(LoginDto, { email: 'a@b.com', password: 'x' })).toHaveLength(0);
    expect((await errorsFor(LoginDto, { email: 'nope', password: '' })).length).toBeGreaterThan(0);
  });

  it('transforms and bounds pagination query params', async () => {
    const ok = plainToInstance(PaginationQueryDto, { page: '2', pageSize: '50' });
    expect(ok.page).toBe(2);
    expect(ok.pageSize).toBe(50);
    expect(await validate(ok)).toHaveLength(0);

    const bad = plainToInstance(PaginationQueryDto, { page: '0', pageSize: '500' });
    expect((await validate(bad)).map((e) => e.property)).toEqual(
      expect.arrayContaining(['page', 'pageSize']),
    );
  });

  it('parses boolean query filters', async () => {
    const query = plainToInstance(ListLeadsQueryDto, { archived: 'true', status: 'QUALIFIED' });
    expect(query.archived).toBe(true);
    expect(await validate(query)).toHaveLength(0);
  });
});

describe('RolesGuard', () => {
  function contextWithRole(role: Role) {
    return {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => ({ user: { id: 'u1', role } }) }),
    };
  }

  it('allows admins and forbids reps on admin-only routes', () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue([Role.ADMIN]) };
    const guard = new RolesGuard(reflector as never);
    expect(guard.canActivate(contextWithRole(Role.ADMIN) as never)).toBe(true);
    expect(() => guard.canActivate(contextWithRole(Role.SALES_REPRESENTATIVE) as never)).toThrow(
      ForbiddenException,
    );
  });

  it('allows everyone when no roles are required', () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(undefined) };
    const guard = new RolesGuard(reflector as never);
    expect(guard.canActivate(contextWithRole(Role.SALES_REPRESENTATIVE) as never)).toBe(true);
  });
});
