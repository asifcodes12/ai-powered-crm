import { Injectable } from '@nestjs/common';
import { AuthUser } from '../common/types';
import { LeadsService } from '../leads/leads.service';
import { LeadEmailDraftDto, LeadSummaryDto } from './ai.dto';
import { AiProviderService } from './ai-provider.service';

const NO_INVENTED_FACTS =
  'Use ONLY the facts in the CRM data below. Do not invent names, dates, prices, ' +
  'products, meetings, promises or any other details that are not present. ' +
  'If information is missing, say it is not recorded instead of guessing.';

@Injectable()
export class AiService {
  constructor(
    private readonly leads: LeadsService,
    private readonly ai: AiProviderService,
  ) {}

  /** Ownership-checked: a rep can only summarise their own leads (admin: any). */
  async leadSummary(user: AuthUser, leadId: string, dto: LeadSummaryDto) {
    const lead = await this.leads.getOwned(user, leadId);
    const prompt = [
      'You are a CRM assistant. Write a short, factual summary of this lead for a sales rep.',
      NO_INVENTED_FACTS,
      'Cover: who they are, status/priority/source, company/contact, open deals, recent activity, open tasks, and a suggested next step based only on the data.',
      dto.instructions ? `Extra instruction from the user: ${dto.instructions}` : '',
      '',
      'CRM data (JSON):',
      JSON.stringify(this.leadContext(lead), null, 2),
    ]
      .filter(Boolean)
      .join('\n');
    const summary = await this.ai.generateText(prompt);
    return { leadId, summary: summary.trim(), generatedAt: new Date().toISOString() };
  }

  /**
   * Returns an editable draft { subject, body }. Nothing is sent — the user
   * reviews/edits the draft in the frontend and sends it themselves.
   */
  async leadEmailDraft(user: AuthUser, leadId: string, dto: LeadEmailDraftDto) {
    const lead = await this.leads.getOwned(user, leadId);
    const prompt = [
      `You are a CRM assistant. Draft a short, professional sales email to this lead. The recipient is the lead, ${lead.name} (${lead.email}). Address the email to ${lead.name} by name in the greeting. The contact in the CRM data is a related company person for context only; do not address the email to the contact and do not use the contact's email or phone as the recipient's.`,
      NO_INVENTED_FACTS,
      `Write from the perspective of the assigned sales rep (${user.name}). Keep it under 180 words. Do not include placeholders like [Your Name] unless the data is missing.`,
      dto.instructions ? `Goal/tone from the user: ${dto.instructions}` : '',
      'Respond with ONLY a JSON object in exactly this shape: {"subject": "...", "body": "..."}',
      '',
      'CRM data (JSON):',
      JSON.stringify(this.leadContext(lead), null, 2),
    ]
      .filter(Boolean)
      .join('\n');
    const raw = await this.ai.generateText(prompt);
    const { subject, body } = parseEmailDraft(raw, lead.name);
    return { leadId, subject, body, generatedAt: new Date().toISOString() };
  }

  /** Only CRM facts are sent to the model — no password hashes or internal ids beyond names. */
  private leadContext(lead: Awaited<ReturnType<LeadsService['getOwned']>>) {
    return {
      lead: {
        name: lead.name,
        email: lead.email,
        phone: lead.phone,
        companyName: lead.company?.name ?? lead.companyName,
        source: lead.source,
        status: lead.status,
        priority: lead.priority,
        notes: lead.notes,
        assignedTo: lead.assignedTo?.name ?? null,
        createdAt: lead.createdAt,
      },
      company: lead.company
        ? {
            name: lead.company.name,
            industry: lead.company.industry,
            website: lead.company.website,
            notes: lead.company.notes,
          }
        : null,
      contact: lead.contact
        ? {
            name: lead.contact.name,
            email: lead.contact.email,
            phone: lead.contact.phone,
            jobTitle: lead.contact.jobTitle,
          }
        : null,
      deals: lead.deals.map((d) => ({
        title: d.title,
        value: d.value,
        stage: d.stage,
        expectedCloseDate: d.expectedCloseDate,
        notes: d.notes,
      })),
      tasks: lead.tasks.map((t) => ({
        title: t.title,
        status: t.status,
        dueDate: t.dueDate,
        description: t.description,
      })),
      activities: lead.activities.slice(0, 20).map((a) => ({
        type: a.type,
        title: a.title,
        description: a.description,
        occurredAt: a.occurredAt,
      })),
    };
  }
}

/** Parses the model's JSON; falls back gracefully so the UI always gets an editable draft. */
export function parseEmailDraft(raw: string, leadName: string): { subject: string; body: string } {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  try {
    const parsed = JSON.parse(cleaned) as { subject?: unknown; body?: unknown };
    if (typeof parsed.body === 'string' && parsed.body.trim()) {
      return {
        subject:
          typeof parsed.subject === 'string' && parsed.subject.trim()
            ? parsed.subject.trim()
            : `Following up, ${leadName}`,
        body: parsed.body.trim(),
      };
    }
  } catch {
    // fall through to plain-text handling
  }
  const subjectMatch = cleaned.match(/^subject:\s*(.+)$/im);
  if (subjectMatch) {
    return {
      subject: subjectMatch[1].trim(),
      body: cleaned.replace(subjectMatch[0], '').trim(),
    };
  }
  return { subject: `Following up, ${leadName}`, body: cleaned };
}
