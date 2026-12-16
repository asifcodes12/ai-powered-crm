# Development Phases

The CRM was built in phases, from foundation to deployment. Each phase
added one working layer on top of the previous one.

## Phase 1 — Foundation

- Chose the recommended stack: Next.js + TypeScript frontend, NestJS
  backend, PostgreSQL with Prisma.
- Set up the monorepo layout: `frontend/`, `backend/`, `docs/`.
- Defined the database schema in `backend/prisma/schema.prisma`:
  User, Lead, Company, Contact, Deal, DealStageHistory, Task, Activity.
- Added Prisma migrations and seed data with sample users and records.

## Phase 2 — Authentication and roles

- Login/logout with JWT tokens and bcrypt password hashing.
- Two roles: Admin and Sales Representative.
- Backend ownership enforcement: representatives only access their own
  assigned or related records.
- Admin user management: create, edit, activate, deactivate, delete.

## Phase 3 — Core CRM records

- Leads: create, edit, archive, delete, search, status/source/owner
  filters, server-side pagination.
- Companies and contacts with related-record detail pages.
- Lead statuses: New, Contacted, Qualified, Converted, Lost.

## Phase 4 — Sales pipeline

- Deals linked to lead, company, contact and assigned representative.
- Deal stages: New Opportunity, In Discussion, Proposal, Negotiation,
  Won, Lost.
- Stage history stored in the database and shown in the UI.
- Tasks linked to lead/contact/deal with upcoming and overdue views.
- Activity notes on lead records.

## Phase 5 — Dashboard

- Database-driven metrics: total leads, open deals, pipeline value,
  won value, pending and overdue tasks.
- Date filter and per-representative summary.
- Graphs built from real data: deal snapshot bars, leads-by-status
  donut, revenue by pipeline stage.

## Phase 6 — AI assistance

- AI lead summary with regenerate.
- Editable AI sales email draft addressed to the lead; never auto-sent.
- Backend-only AI calls: OpenRouter primary (`openrouter/free`),
  Gemini fallback. Keys stay in backend environment variables.

## Phase 7 — Automation, docs and tests

- Automation: a lead becoming Qualified creates one follow-up task,
  with duplicate prevention.
- Swagger/OpenAPI documentation at `/api/docs`.
- Jest test suite covering auth, ownership, leads, deals, dashboard,
  automation and AI parsing.
- ERD and README setup/demo instructions.

## Phase 8 — Professional UI

- Top pill navigation with black active state, orange/white design.
- Kanban deals board with stage columns, totals and history.
- Realistic sample names instead of demo labels.

## Phase 9 — Deployment

- GitHub repository with `.env` files excluded.
- Backend on Render, frontend on Vercel, database on Neon PostgreSQL.
- CORS restricted to the frontend origin.
