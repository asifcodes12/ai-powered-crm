import { ForbiddenException } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { AuthUser } from './types';

/**
 * Ownership rules (enforced in the backend, never trusted from the client):
 * - ADMIN sees and manages everything.
 * - SALES_REPRESENTATIVE sees only leads/deals/tasks assigned to them, plus
 *   companies/contacts/activities related to those records (or created by them).
 */
export const isAdmin = (user: AuthUser): boolean => user.role === Role.ADMIN;

export function leadScope(user: AuthUser): Prisma.LeadWhereInput {
  return isAdmin(user) ? {} : { assignedToId: user.id };
}

export function dealScope(user: AuthUser): Prisma.DealWhereInput {
  return isAdmin(user) ? {} : { assignedToId: user.id };
}

export function taskScope(user: AuthUser): Prisma.TaskWhereInput {
  return isAdmin(user) ? {} : { assignedToId: user.id };
}

export function companyScope(user: AuthUser): Prisma.CompanyWhereInput {
  if (isAdmin(user)) return {};
  return {
    OR: [
      { createdById: user.id },
      { leads: { some: { assignedToId: user.id } } },
      { deals: { some: { assignedToId: user.id } } },
    ],
  };
}

export function contactScope(user: AuthUser): Prisma.ContactWhereInput {
  if (isAdmin(user)) return {};
  return {
    OR: [
      { createdById: user.id },
      { leads: { some: { assignedToId: user.id } } },
      { deals: { some: { assignedToId: user.id } } },
      { tasks: { some: { assignedToId: user.id } } },
    ],
  };
}

export function activityScope(user: AuthUser): Prisma.ActivityWhereInput {
  if (isAdmin(user)) return {};
  return {
    OR: [
      { createdById: user.id },
      { lead: { assignedToId: user.id } },
      { deal: { assignedToId: user.id } },
      { contact: { createdById: user.id } },
    ],
  };
}

export function assertCanAccessAssigned(
  user: AuthUser,
  assignedToId: string | null | undefined,
  resource = 'record',
): void {
  if (!isAdmin(user) && assignedToId !== user.id) {
    throw new ForbiddenException(`You do not have access to this ${resource}`);
  }
}

/**
 * A rep may only assign work to themselves. Returns the effective assignee id.
 * Admins may assign to anyone (or leave unassigned when `fallback` is undefined).
 */
export function resolveAssignee(
  user: AuthUser,
  requested: string | null | undefined,
  fallback?: string | null,
): string | null {
  if (!isAdmin(user)) {
    if (requested && requested !== user.id) {
      throw new ForbiddenException('Sales representatives can only assign records to themselves');
    }
    return user.id;
  }
  if (requested === undefined) return fallback ?? null;
  return requested;
}
