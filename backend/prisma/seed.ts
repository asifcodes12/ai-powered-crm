import {
  ActivityType,
  DealStage,
  LeadSource,
  LeadStatus,
  Priority,
  PrismaClient,
  Role,
  TaskStatus,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';

/**
 * Professional business data for local use — no real customer records.
 * Idempotent: fixed ids + upserts, safe to run repeatedly.
 *
 * Seeded test logins (local development only, change before any real deployment):
 *   admin@crm.local / Admin123!   (ADMIN)
 *   rep@crm.local   / Rep123!     (SALES_REPRESENTATIVE)
 *   rep2@crm.local  / Rep123!     (SALES_REPRESENTATIVE)
 */
const prisma = new PrismaClient();

const daysFromNow = (days: number): Date => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

async function main(): Promise<void> {
  const adminHash = await bcrypt.hash('Admin123!', 10);
  const repHash = await bcrypt.hash('Rep123!', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@crm.local' },
    update: { name: 'Asif Ali', role: Role.ADMIN, isActive: true, passwordHash: adminHash },
    create: {
      id: 'seed-user-admin',
      name: 'Asif Ali',
      email: 'admin@crm.local',
      passwordHash: adminHash,
      role: Role.ADMIN,
    },
  });
  const rep = await prisma.user.upsert({
    where: { email: 'rep@crm.local' },
    update: { name: 'Ahmed Khan', role: Role.SALES_REPRESENTATIVE, isActive: true, passwordHash: repHash },
    create: {
      id: 'seed-user-rep',
      name: 'Ahmed Khan',
      email: 'rep@crm.local',
      passwordHash: repHash,
      role: Role.SALES_REPRESENTATIVE,
    },
  });
  const rep2 = await prisma.user.upsert({
    where: { email: 'rep2@crm.local' },
    update: { name: 'Sara Malik', role: Role.SALES_REPRESENTATIVE, isActive: true, passwordHash: repHash },
    create: {
      id: 'seed-user-rep2',
      name: 'Sara Malik',
      email: 'rep2@crm.local',
      passwordHash: repHash,
      role: Role.SALES_REPRESENTATIVE,
    },
  });

  const acme = await prisma.company.upsert({
    where: { id: 'seed-company-acme' },
    update: {
      name: 'Acme Widgets',
      industry: 'Manufacturing',
      website: 'https://acmewidgets.com',
      email: 'hello@acmewidgets.com',
      phone: '+1-555-0100',
      address: '100 Market Street, Lahore',
      notes: 'Manufacturing customer evaluating team-wide rollout.',
    },
    create: {
      id: 'seed-company-acme',
      name: 'Acme Widgets',
      industry: 'Manufacturing',
      website: 'https://acmewidgets.com',
      email: 'hello@acmewidgets.com',
      phone: '+1-555-0100',
      address: '100 Market Street, Lahore',
      notes: 'Manufacturing customer evaluating team-wide rollout.',
      createdById: admin.id,
    },
  });
  const globex = await prisma.company.upsert({
    where: { id: 'seed-company-globex' },
    update: {
      name: 'Globex Labs',
      industry: 'Software',
      website: 'https://globexlabs.com',
      email: 'team@globexlabs.com',
      phone: '+1-555-0101',
      address: '88 Innovation Road, Islamabad',
      notes: 'Software company interested in pipeline visibility.',
    },
    create: {
      id: 'seed-company-globex',
      name: 'Globex Labs',
      industry: 'Software',
      website: 'https://globexlabs.com',
      email: 'team@globexlabs.com',
      phone: '+1-555-0101',
      address: '88 Innovation Road, Islamabad',
      notes: 'Software company interested in pipeline visibility.',
      createdById: rep.id,
    },
  });
  const initech = await prisma.company.upsert({
    where: { id: 'seed-company-initech' },
    update: {
      name: 'Initech Retail',
      industry: 'Retail',
      website: 'https://initechretail.com',
      email: 'ops@initechretail.com',
      phone: '+1-555-0102',
      address: '240 Commerce Avenue, Karachi',
      notes: 'Retail customer reviewing a pilot programme for store teams.',
    },
    create: {
      id: 'seed-company-initech',
      name: 'Initech Retail',
      industry: 'Retail',
      website: 'https://initechretail.com',
      email: 'ops@initechretail.com',
      phone: '+1-555-0102',
      address: '240 Commerce Avenue, Karachi',
      notes: 'Retail customer reviewing a pilot programme for store teams.',
      createdById: rep2.id,
    },
  });

  const contactA = await prisma.contact.upsert({
    where: { id: 'seed-contact-a' },
    update: { name: 'Ali Raza', email: 'ali.raza@acmewidgets.com', phone: '+1-555-0110', jobTitle: 'Operations Manager', companyId: acme.id },
    create: {
      id: 'seed-contact-a',
      name: 'Ali Raza',
      email: 'ali.raza@acmewidgets.com',
      phone: '+1-555-0110',
      jobTitle: 'Operations Manager',
      companyId: acme.id,
      createdById: admin.id,
    },
  });
  const contactB = await prisma.contact.upsert({
    where: { id: 'seed-contact-b' },
    update: { name: 'Bilal Ahmed', email: 'bilal.ahmed@globexlabs.com', phone: '+1-555-0111', jobTitle: 'CTO', companyId: globex.id },
    create: {
      id: 'seed-contact-b',
      name: 'Bilal Ahmed',
      email: 'bilal.ahmed@globexlabs.com',
      phone: '+1-555-0111',
      jobTitle: 'CTO',
      companyId: globex.id,
      createdById: rep.id,
    },
  });
  const contactC = await prisma.contact.upsert({
    where: { id: 'seed-contact-c' },
    update: { name: 'Kamran Shah', email: 'kamran.shah@initechretail.com', jobTitle: 'Store Director', companyId: initech.id },
    create: {
      id: 'seed-contact-c',
      name: 'Kamran Shah',
      email: 'kamran.shah@initechretail.com',
      jobTitle: 'Store Director',
      companyId: initech.id,
      createdById: rep2.id,
    },
  });

  const leadQualified = await prisma.lead.upsert({
    where: { id: 'seed-lead-qualified' },
    update: {
      name: 'Ali Raza',
      email: 'ali.raza@acmewidgets.com',
      phone: '+1-555-0110',
      companyId: acme.id,
      contactId: contactA.id,
      notes: 'Requested a product walkthrough and pricing for a 25-seat team.',
    },
    create: {
      id: 'seed-lead-qualified',
      name: 'Ali Raza',
      email: 'ali.raza@acmewidgets.com',
      phone: '+1-555-0110',
      companyId: acme.id,
      contactId: contactA.id,
      source: LeadSource.WEBSITE,
      status: LeadStatus.QUALIFIED,
      priority: Priority.HIGH,
      assignedToId: rep.id,
      notes: 'Requested a product walkthrough and pricing for a 25-seat team.',
    },
  });
  const leadNew = await prisma.lead.upsert({
    where: { id: 'seed-lead-new' },
    update: {
      name: 'Bilal Ahmed',
      email: 'bilal.ahmed@globexlabs.com',
      phone: '+1-555-0111',
      companyId: globex.id,
      contactId: contactB.id,
      notes: 'Referred by an existing customer and asked for an introductory call.',
    },
    create: {
      id: 'seed-lead-new',
      name: 'Bilal Ahmed',
      email: 'bilal.ahmed@globexlabs.com',
      phone: '+1-555-0111',
      companyId: globex.id,
      contactId: contactB.id,
      source: LeadSource.REFERRAL,
      status: LeadStatus.CONTACTED,
      priority: Priority.MEDIUM,
      assignedToId: rep.id,
      notes: 'Referred by an existing customer and asked for an introductory call.',
    },
  });
  const leadRep2 = await prisma.lead.upsert({
    where: { id: 'seed-lead-rep2' },
    update: {
      name: 'Kamran Shah',
      email: 'kamran.shah@initechretail.com',
      companyId: initech.id,
      contactId: contactC.id,
      notes: 'Met at a technology expo and asked for retail workflow details.',
    },
    create: {
      id: 'seed-lead-rep2',
      name: 'Kamran Shah',
      email: 'kamran.shah@initechretail.com',
      companyId: initech.id,
      contactId: contactC.id,
      source: LeadSource.OTHER,
      status: LeadStatus.NEW,
      priority: Priority.LOW,
      assignedToId: rep2.id,
      notes: 'Met at a technology expo and asked for retail workflow details.',
    },
  });
  await prisma.lead.upsert({
    where: { id: 'seed-lead-unassigned' },
    update: {
      name: 'Daniyal Tariq',
      email: 'daniyal.tariq@northwindtraders.com',
      companyName: 'Northwind Traders',
      notes: 'Website enquiry awaiting assignment to a sales representative.',
    },
    create: {
      id: 'seed-lead-unassigned',
      name: 'Daniyal Tariq',
      email: 'daniyal.tariq@northwindtraders.com',
      companyName: 'Northwind Traders',
      source: LeadSource.SOCIAL_MEDIA,
      status: LeadStatus.NEW,
      priority: Priority.MEDIUM,
      notes: 'Website enquiry awaiting assignment to a sales representative.',
    },
  });

  const dealOpen = await prisma.deal.upsert({
    where: { id: 'seed-deal-open' },
    update: { title: 'Acme Widgets — annual plan', notes: 'Proposal sent for a 25-seat annual plan.' },
    create: {
      id: 'seed-deal-open',
      title: 'Acme Widgets — annual plan',
      value: 12000,
      expectedCloseDate: daysFromNow(14),
      stage: DealStage.PROPOSAL,
      assignedToId: rep.id,
      leadId: leadQualified.id,
      companyId: acme.id,
      contactId: contactA.id,
      notes: 'Proposal sent for a 25-seat annual plan.',
    },
  });
  const dealWon = await prisma.deal.upsert({
    where: { id: 'seed-deal-won' },
    update: { title: 'Globex Labs — starter plan' },
    create: {
      id: 'seed-deal-won',
      title: 'Globex Labs — starter plan',
      value: 4500,
      expectedCloseDate: daysFromNow(-3),
      stage: DealStage.WON,
      assignedToId: rep.id,
      leadId: leadNew.id,
      companyId: globex.id,
      contactId: contactB.id,
    },
  });
  const dealRep2 = await prisma.deal.upsert({
    where: { id: 'seed-deal-rep2' },
    update: { title: 'Initech Retail — pilot programme' },
    create: {
      id: 'seed-deal-rep2',
      title: 'Initech Retail — pilot programme',
      value: 3000,
      expectedCloseDate: daysFromNow(30),
      stage: DealStage.NEW_OPPORTUNITY,
      assignedToId: rep2.id,
      leadId: leadRep2.id,
      companyId: initech.id,
      contactId: contactC.id,
    },
  });

  // Stage history (fixed ids keep re-runs idempotent).
  const history: {
    id: string;
    dealId: string;
    fromStage: DealStage | null;
    toStage: DealStage;
    changedById: string;
  }[] = [
    { id: 'seed-history-1', dealId: dealOpen.id, fromStage: null, toStage: DealStage.NEW_OPPORTUNITY, changedById: rep.id },
    { id: 'seed-history-2', dealId: dealOpen.id, fromStage: DealStage.NEW_OPPORTUNITY, toStage: DealStage.IN_DISCUSSION, changedById: rep.id },
    { id: 'seed-history-3', dealId: dealOpen.id, fromStage: DealStage.IN_DISCUSSION, toStage: DealStage.PROPOSAL, changedById: rep.id },
    { id: 'seed-history-4', dealId: dealWon.id, fromStage: null, toStage: DealStage.NEW_OPPORTUNITY, changedById: rep.id },
    { id: 'seed-history-5', dealId: dealWon.id, fromStage: DealStage.NEW_OPPORTUNITY, toStage: DealStage.WON, changedById: rep.id },
    { id: 'seed-history-6', dealId: dealRep2.id, fromStage: null, toStage: DealStage.NEW_OPPORTUNITY, changedById: rep2.id },
  ];
  for (const h of history) {
    await prisma.dealStageHistory.upsert({ where: { id: h.id }, update: {}, create: h });
  }

  await prisma.task.upsert({
    where: { automationKey: `lead-qualified:${leadQualified.id}` },
    update: {
      title: `Follow up with ${leadQualified.name}`,
      description: `Automated follow-up: lead "${leadQualified.name}" was marked QUALIFIED.`,
    },
    create: {
      id: 'seed-task-automation',
      title: `Follow up with ${leadQualified.name}`,
      description: `Automated follow-up: lead "${leadQualified.name}" was marked QUALIFIED.`,
      dueDate: daysFromNow(2),
      status: TaskStatus.PENDING,
      priority: Priority.HIGH,
      assignedToId: rep.id,
      leadId: leadQualified.id,
      contactId: contactA.id,
      automationKey: `lead-qualified:${leadQualified.id}`,
    },
  });
  await prisma.task.upsert({
    where: { id: 'seed-task-overdue' },
    update: { title: 'Send pricing sheet to Bilal Ahmed', description: 'Pricing sheet requested during the introductory call.' },
    create: {
      id: 'seed-task-overdue',
      title: 'Send pricing sheet to Bilal Ahmed',
      description: 'Pricing sheet requested during the introductory call.',
      dueDate: daysFromNow(-1),
      status: TaskStatus.PENDING,
      assignedToId: rep.id,
      leadId: leadNew.id,
      contactId: contactB.id,
    },
  });
  await prisma.task.upsert({
    where: { id: 'seed-task-upcoming' },
    update: { title: 'Intro call with Kamran Shah' },
    create: {
      id: 'seed-task-upcoming',
      title: 'Intro call with Kamran Shah',
      dueDate: daysFromNow(3),
      status: TaskStatus.PENDING,
      assignedToId: rep2.id,
      leadId: leadRep2.id,
      contactId: contactC.id,
      dealId: dealRep2.id,
    },
  });
  await prisma.task.upsert({
    where: { id: 'seed-task-done' },
    update: { title: 'Product walkthrough with Ali Raza' },
    create: {
      id: 'seed-task-done',
      title: 'Product walkthrough with Ali Raza',
      dueDate: daysFromNow(-2),
      status: TaskStatus.COMPLETED,
      completedAt: daysFromNow(-2),
      assignedToId: rep.id,
      leadId: leadQualified.id,
      dealId: dealOpen.id,
    },
  });

  const activities: {
    id: string;
    type: ActivityType;
    title: string;
    description: string;
    leadId?: string;
    dealId?: string;
    contactId?: string;
    createdById: string;
    occurredAt: Date;
  }[] = [
    {
      id: 'seed-activity-1',
      type: ActivityType.CALL,
      title: 'Discovery call',
      description: 'Discussed team size, current workflow and implementation timeline.',
      leadId: leadQualified.id,
      contactId: contactA.id,
      createdById: rep.id,
      occurredAt: daysFromNow(-2),
    },
    {
      id: 'seed-activity-2',
      type: ActivityType.EMAIL,
      title: 'Proposal sent',
      description: 'Sent the annual-plan proposal and pricing breakdown.',
      leadId: leadQualified.id,
      dealId: dealOpen.id,
      createdById: rep.id,
      occurredAt: daysFromNow(-1),
    },
    {
      id: 'seed-activity-3',
      type: ActivityType.NOTE,
      title: 'Referral context',
      description: 'Referred by an existing customer; prefers email for next steps.',
      leadId: leadNew.id,
      createdById: rep.id,
      occurredAt: daysFromNow(-1),
    },
    {
      id: 'seed-activity-4',
      type: ActivityType.MEETING,
      title: 'Expo conversation',
      description: 'Introduced the retail workflow and agreed to schedule a follow-up call.',
      leadId: leadRep2.id,
      contactId: contactC.id,
      createdById: rep2.id,
      occurredAt: daysFromNow(-4),
    },
  ];
  for (const a of activities) {
    await prisma.activity.upsert({
      where: { id: a.id },
      update: { title: a.title, description: a.description },
      create: a,
    });
  }

  // eslint-disable-next-line no-console
  console.log('Seed complete: 3 users, 3 companies, 3 contacts, 4 leads, 3 deals, 4 tasks, 4 activities.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
