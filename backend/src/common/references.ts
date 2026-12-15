import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { companyScope, contactScope, isAdmin } from './ownership';
import { AuthUser } from './types';

/** Referenced records must exist, and a rep may only link records they can see. */

export async function assertAssigneeExists(
  prisma: PrismaService,
  assignedToId: string | null | undefined,
): Promise<void> {
  if (!assignedToId) return;
  const user = await prisma.user.findUnique({ where: { id: assignedToId } });
  if (!user) throw new BadRequestException('Assigned user does not exist');
  if (!user.isActive) throw new BadRequestException('Assigned user is deactivated');
}

export async function assertCompanyLinkable(
  prisma: PrismaService,
  user: AuthUser,
  companyId: string | null | undefined,
): Promise<void> {
  if (!companyId) return;
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) throw new BadRequestException('Company does not exist');
  if (!isAdmin(user)) {
    const visible = await prisma.company.findFirst({
      where: { id: companyId, ...companyScope(user) },
    });
    if (!visible) throw new ForbiddenException('You do not have access to this company');
  }
}

export async function assertContactLinkable(
  prisma: PrismaService,
  user: AuthUser,
  contactId: string | null | undefined,
): Promise<void> {
  if (!contactId) return;
  const contact = await prisma.contact.findUnique({ where: { id: contactId } });
  if (!contact) throw new BadRequestException('Contact does not exist');
  if (!isAdmin(user)) {
    const visible = await prisma.contact.findFirst({
      where: { id: contactId, ...contactScope(user) },
    });
    if (!visible) throw new ForbiddenException('You do not have access to this contact');
  }
}

export async function assertLeadLinkable(
  prisma: PrismaService,
  user: AuthUser,
  leadId: string | null | undefined,
): Promise<void> {
  if (!leadId) return;
  const lead = await prisma.lead.findUnique({ where: { id: leadId } });
  if (!lead) throw new BadRequestException('Lead does not exist');
  if (!isAdmin(user) && lead.assignedToId !== user.id) {
    throw new ForbiddenException('You do not have access to this lead');
  }
}

export async function assertDealLinkable(
  prisma: PrismaService,
  user: AuthUser,
  dealId: string | null | undefined,
): Promise<void> {
  if (!dealId) return;
  const deal = await prisma.deal.findUnique({ where: { id: dealId } });
  if (!deal) throw new BadRequestException('Deal does not exist');
  if (!isAdmin(user) && deal.assignedToId !== user.id) {
    throw new ForbiddenException('You do not have access to this deal');
  }
}
