import { ForbiddenException } from '@nestjs/common';
import { DealStage, Role } from '@prisma/client';
import { AuthUser } from '../common/types';
import { DealsService } from './deals.service';

const rep: AuthUser = { id: 'rep-1', email: 'rep@crm.local', name: 'Rep', role: Role.SALES_REPRESENTATIVE, isActive: true };
const rep2: AuthUser = { id: 'rep-2', email: 'rep2@crm.local', name: 'Rep Two', role: Role.SALES_REPRESENTATIVE, isActive: true };

function makeService(existingDeal?: Record<string, unknown>) {
  const tx = {
    deal: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'deal-1',
        ...data,
        value: data.value,
      })),
      update: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        ...existingDeal,
        ...data,
      })),
    },
    dealStageHistory: { create: jest.fn().mockResolvedValue({ id: 'history-1' }) },
  };
  const prisma = {
    deal: { findUnique: jest.fn().mockResolvedValue(existingDeal ?? null) },
    user: { findUnique: jest.fn().mockResolvedValue({ id: rep.id, isActive: true }) },
    $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  return { service: new DealsService(prisma as never), tx, prisma };
}

describe('DealsService stage history', () => {
  it('writes an initial history row (fromStage null) on create, in the same transaction', async () => {
    const { service, tx, prisma } = makeService();
    const deal = await service.create(rep, { title: 'Acme deal', value: 5000, stage: DealStage.IN_DISCUSSION });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.dealStageHistory.create).toHaveBeenCalledWith({
      data: { dealId: 'deal-1', fromStage: null, toStage: DealStage.IN_DISCUSSION, changedById: rep.id },
    });
    expect(deal.value).toBe(5000);
    expect(deal.assignedToId).toBe(rep.id); // rep forced to self
  });

  it('writes a history row with from/to stages when the stage changes', async () => {
    const existing = { id: 'deal-1', title: 'Acme deal', value: 5000, stage: DealStage.PROPOSAL, assignedToId: rep.id };
    const { service, tx } = makeService(existing);
    await service.update(rep, 'deal-1', { stage: DealStage.WON });
    expect(tx.dealStageHistory.create).toHaveBeenCalledWith({
      data: { dealId: 'deal-1', fromStage: DealStage.PROPOSAL, toStage: DealStage.WON, changedById: rep.id },
    });
  });

  it('does not write history when the stage does not change', async () => {
    const existing = { id: 'deal-1', title: 'Acme deal', value: 5000, stage: DealStage.PROPOSAL, assignedToId: rep.id };
    const { service, tx } = makeService(existing);
    await service.update(rep, 'deal-1', { title: 'Renamed', stage: DealStage.PROPOSAL });
    expect(tx.dealStageHistory.create).not.toHaveBeenCalled();
  });

  it('forbids a rep from updating another rep\'s deal', async () => {
    const existing = { id: 'deal-1', title: 'Acme deal', value: 1, stage: DealStage.NEW_OPPORTUNITY, assignedToId: rep.id };
    const { service } = makeService(existing);
    await expect(service.update(rep2, 'deal-1', { stage: DealStage.WON })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
