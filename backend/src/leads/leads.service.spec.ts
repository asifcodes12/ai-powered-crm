import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { LeadStatus, Role } from '@prisma/client';
import { AuthUser } from '../common/types';
import { LeadsService, qualifiedAutomationKey } from './leads.service';

const admin: AuthUser = { id: 'admin-1', email: 'admin@crm.local', name: 'Admin', role: Role.ADMIN, isActive: true };
const rep: AuthUser = { id: 'rep-1', email: 'rep@crm.local', name: 'Rep', role: Role.SALES_REPRESENTATIVE, isActive: true };
const rep2: AuthUser = { id: 'rep-2', email: 'rep2@crm.local', name: 'Rep Two', role: Role.SALES_REPRESENTATIVE, isActive: true };

function baseLead(overrides: Record<string, unknown> = {}) {
  return {
    id: 'lead-1',
    name: 'Alex Example',
    email: 'alex@acme.example',
    phone: null,
    companyId: null,
    companyName: null,
    contactId: null,
    source: 'WEBSITE',
    status: LeadStatus.CONTACTED,
    priority: 'MEDIUM',
    assignedToId: rep.id,
    notes: null,
    archived: false,
    company: null,
    contact: null,
    assignedTo: null,
    activities: [],
    deals: [],
    tasks: [],
    ...overrides,
  };
}

describe('LeadsService ownership', () => {
  it('forbids a rep from viewing another rep\'s lead', async () => {
    const prisma = { lead: { findUnique: jest.fn().mockResolvedValue(baseLead()) } };
    const service = new LeadsService(prisma as never);
    await expect(service.get(rep2, 'lead-1')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows the owning rep and any admin', async () => {
    const prisma = { lead: { findUnique: jest.fn().mockResolvedValue(baseLead()) } };
    const service = new LeadsService(prisma as never);
    await expect(service.get(rep, 'lead-1')).resolves.toMatchObject({ id: 'lead-1' });
    await expect(service.get(admin, 'lead-1')).resolves.toMatchObject({ id: 'lead-1' });
  });

  it('returns 404 for a missing lead', async () => {
    const prisma = { lead: { findUnique: jest.fn().mockResolvedValue(null) } };
    const service = new LeadsService(prisma as never);
    await expect(service.get(admin, 'nope')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('scopes list queries to the rep, and an owner filter can only narrow', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      lead: { findMany, count: jest.fn().mockResolvedValue(0) },
      $transaction: jest.fn(async (arg: unknown) => Promise.all(arg as Promise<unknown>[])),
    };
    const service = new LeadsService(prisma as never);
    await service.list(rep, { page: 1, pageSize: 20, sortOrder: 'desc', assignedToId: rep2.id });
    const where = findMany.mock.calls[0][0].where;
    expect(where.assignedToId).toBe(rep.id); // scope pinned to self
    expect(where.AND).toEqual([{ assignedToId: rep2.id }]); // filter ANDs, never widens
    expect(where.archived).toBe(false);
  });

  it('forbids a rep assigning a new lead to someone else', async () => {
    const service = new LeadsService({} as never);
    await expect(
      service.create(rep, { name: 'X', email: 'x@example.com', assignedToId: rep2.id }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('LeadsService QUALIFIED automation', () => {
  function makeService(existingTask: unknown) {
    const tx = {
      lead: {
        update: jest.fn().mockResolvedValue(baseLead({ status: LeadStatus.QUALIFIED })),
      },
      task: {
        findUnique: jest.fn().mockResolvedValue(existingTask),
        upsert: jest.fn().mockResolvedValue({ id: 'task-1' }),
      },
    };
    const prisma = {
      lead: { findUnique: jest.fn().mockResolvedValue(baseLead()) },
      user: { findUnique: jest.fn().mockResolvedValue({ id: rep.id, isActive: true }) },
      $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
    };
    return { service: new LeadsService(prisma as never), tx };
  }

  it('creates exactly one follow-up task due in 2 days on transition to QUALIFIED', async () => {
    const { service, tx } = makeService(null);
    const before = Date.now();
    const result = await service.update(rep, 'lead-1', { status: LeadStatus.QUALIFIED });
    expect(result.automationTaskCreated).toBe(true);
    expect(tx.task.upsert).toHaveBeenCalledTimes(1);
    const arg = tx.task.upsert.mock.calls[0][0];
    expect(arg.where).toEqual({ automationKey: qualifiedAutomationKey('lead-1') });
    expect(arg.create.automationKey).toBe('lead-qualified:lead-1');
    expect(arg.create.assignedToId).toBe(rep.id);
    expect(arg.create.leadId).toBe('lead-1');
    const due = new Date(arg.create.dueDate).getTime();
    const twoDays = 2 * 24 * 60 * 60 * 1000;
    expect(due).toBeGreaterThanOrEqual(before + twoDays - 5000);
    expect(due).toBeLessThanOrEqual(Date.now() + twoDays + 5000);
  });

  it('is idempotent: re-qualifying does not create a second task', async () => {
    const { service, tx } = makeService({ id: 'task-1', automationKey: 'lead-qualified:lead-1' });
    const result = await service.update(rep, 'lead-1', { status: LeadStatus.QUALIFIED });
    expect(result.automationTaskCreated).toBe(false);
    expect(tx.task.upsert).not.toHaveBeenCalled();
  });

  it('does not run the automation when the lead was already QUALIFIED', async () => {
    const { service, tx } = makeService(null);
    (service as unknown as { prisma: { lead: { findUnique: jest.Mock } } }).prisma.lead.findUnique.mockResolvedValue(
      baseLead({ status: LeadStatus.QUALIFIED }),
    );
    const result = await service.update(rep, 'lead-1', { status: LeadStatus.QUALIFIED, notes: 'hi' });
    expect(result.automationTaskCreated).toBe(false);
    expect(tx.task.findUnique).not.toHaveBeenCalled();
    expect(tx.task.upsert).not.toHaveBeenCalled();
  });
});
