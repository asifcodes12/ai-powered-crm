import { BadGatewayException, ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { AuthUser } from '../common/types';
import { AiService, parseEmailDraft } from './ai.service';

const rep: AuthUser = { id: 'rep-1', email: 'rep@crm.local', name: 'Demo Rep', role: Role.SALES_REPRESENTATIVE, isActive: true };

const leadDetail = {
  id: 'lead-1',
  name: 'Alex Example',
  email: 'alex@acme.example',
  phone: null,
  companyName: null,
  source: 'WEBSITE',
  status: 'QUALIFIED',
  priority: 'HIGH',
  notes: 'Asked for pricing for 25 seats.',
  createdAt: new Date('2026-12-01T00:00:00Z'),
  company: { name: 'Acme Widgets (Demo)', industry: 'Manufacturing', website: null, notes: null },
  contact: null,
  assignedTo: { name: 'Demo Rep' },
  deals: [{ title: 'Annual plan', value: 12000, stage: 'PROPOSAL', expectedCloseDate: null, notes: null }],
  tasks: [],
  activities: [
    { type: 'CALL', title: 'Discovery', description: 'Discussed 25 seats.', occurredAt: new Date() },
  ],
};

function makeService(generateText: jest.Mock, getOwned?: jest.Mock) {
  const leads = { getOwned: getOwned ?? jest.fn().mockResolvedValue(leadDetail) };
  const gemini = { generateText };
  return { service: new AiService(leads as never, gemini as never), leads, gemini };
}

describe('AiService (Gemini mocked)', () => {
  it('summarises a lead using only CRM facts in the prompt', async () => {
    const generateText = jest.fn().mockResolvedValue('Alex from Acme is QUALIFIED...');
    const { service } = makeService(generateText);
    const result = await service.leadSummary(rep, 'lead-1', {});
    expect(result).toMatchObject({ leadId: 'lead-1', summary: 'Alex from Acme is QUALIFIED...' });
    const prompt = generateText.mock.calls[0][0] as string;
    expect(prompt).toContain('Do not invent');
    expect(prompt).toContain('Alex Example');
    expect(prompt).toContain('25 seats');
    expect(prompt).not.toContain('passwordHash');
  });

  it('returns an editable email draft { subject, body } and never sends anything', async () => {
    const generateText = jest
      .fn()
      .mockResolvedValue('{"subject":"Your annual plan proposal","body":"Hi Alex, following up..."}');
    const { service } = makeService(generateText);
    const result = await service.leadEmailDraft(rep, 'lead-1', { instructions: 'friendly follow-up' });
    expect(result.subject).toBe('Your annual plan proposal');
    expect(result.body).toContain('Hi Alex');
    expect(generateText.mock.calls[0][0]).toContain('friendly follow-up');
  });

  it('propagates AI failures gracefully (no fabricated fallback content)', async () => {
    const generateText = jest
      .fn()
      .mockRejectedValue(new BadGatewayException('The AI service returned an error. Please try again later.'));
    const { service } = makeService(generateText);
    await expect(service.leadSummary(rep, 'lead-1', {})).rejects.toBeInstanceOf(BadGatewayException);
    await expect(service.leadEmailDraft(rep, 'lead-1', {})).rejects.toBeInstanceOf(BadGatewayException);
  });

  it('enforces lead ownership before calling the AI', async () => {
    const generateText = jest.fn();
    const getOwned = jest.fn().mockRejectedValue(new ForbiddenException('You do not have access to this lead'));
    const { service } = makeService(generateText, getOwned);
    await expect(service.leadSummary(rep, 'lead-9', {})).rejects.toBeInstanceOf(ForbiddenException);
    expect(generateText).not.toHaveBeenCalled();
  });
});

describe('parseEmailDraft', () => {
  it('parses fenced JSON', () => {
    expect(parseEmailDraft('```json\n{"subject":"S","body":"B"}\n```', 'Alex')).toEqual({
      subject: 'S',
      body: 'B',
    });
  });

  it('falls back to plain text with a default subject', () => {
    expect(parseEmailDraft('Hi Alex, just checking in.', 'Alex')).toEqual({
      subject: 'Following up, Alex',
      body: 'Hi Alex, just checking in.',
    });
  });

  it('extracts a Subject: line from plain text', () => {
    expect(parseEmailDraft('Subject: Hello\n\nBody here', 'Alex')).toEqual({
      subject: 'Hello',
      body: 'Body here',
    });
  });
});
