# CRM Sales App — Backend

NestJS 11 + TypeScript + PostgreSQL + Prisma 6. JWT auth (bcryptjs), role-based
ownership enforced in the backend, Swagger docs, Jest tests, Gemini/OpenRouter AI lead tools with fallback.

## Quick start

```bash
cp .env.example .env   # fill in DATABASE_URL, JWT_SECRET, AI keys, ...
npm install
npx prisma migrate deploy   # or: npx prisma migrate dev (creates/applies migrations)
npm run prisma:seed         # synthetic demo data (idempotent)
npm run start:dev
```

- API base: `http://localhost:4000/api` (`PORT` env to change)
- Swagger UI: `http://localhost:4000/api/docs`
- CORS: `CORS_ORIGIN` env, comma-separated (default `http://localhost:3000`)

## Environment variables (names only — see `.env.example`)

| Name | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Secret used to sign JWTs (required in real deployments) |
| `JWT_EXPIRES_IN` | Token lifetime, e.g. `7d` (default `7d`) |
| `PORT` | HTTP port (default `4000`) |
| `CORS_ORIGIN` | Allowed frontend origin(s), comma-separated |
| `AI_PROVIDER` | Primary AI provider: `gemini` (default) or `openrouter` |
| `GEMINI_API_KEY` | Google Gemini API key for AI endpoints (server-side only) |
| `GEMINI_MODEL` | Optional model override (default `gemini-2.5-flash`) |
| `GEMINI_TIMEOUT_MS` | Optional Gemini request timeout (default `15000`) |
| `OPENROUTER_API_KEY` | OpenRouter API key for AI endpoints (server-side only) |
| `OPENROUTER_MODEL` | Optional model override (default free `meta-llama/llama-3.3-70b-instruct:free`) |
| `OPENROUTER_TIMEOUT_MS` | Optional OpenRouter request timeout (default `20000`) |
| `AI_TIMEOUT_MS` | Optional shared AI timeout fallback for both providers |

## Seeded demo accounts (synthetic, local development only)

| Email | Password | Role |
| --- | --- | --- |
| `admin@crm.local` | `Admin123!` | `ADMIN` |
| `rep@crm.local` | `Rep123!` | `SALES_REPRESENTATIVE` |
| `rep2@crm.local` | `Rep123!` | `SALES_REPRESENTATIVE` |

Change/remove these before any real deployment. Seed also creates demo
companies, contacts, leads, deals (with stage history), tasks and activities.

## API contract

- JSON, camelCase. All routes under `/api`; everything except `POST /api/auth/login`
  requires `Authorization: Bearer <accessToken>`.
- Login: `POST /api/auth/login { email, password }` → `{ accessToken, user }`.
  `POST /api/auth/logout`, `GET /api/auth/me`.
- List endpoints return `{ data, total, page, pageSize }` and accept
  `page`, `pageSize` (max 100), `search`, `sortBy`, `sortOrder` plus resource filters.
- Errors are consistent: `{ statusCode, message, error, timestamp, path }`
  (`message` is a string array for validation errors).

| Resource | Endpoints |
| --- | --- |
| Users (admin only) | `POST/GET /users`, `GET/PATCH /users/:id`, `PATCH /users/:id/activate`, `PATCH /users/:id/deactivate` |
| Leads | `POST/GET /leads` (filters `status`, `source`, `priority`, `assignedToId`/`ownerId`, `archived`; search name/email), `GET/PATCH/DELETE /leads/:id`, `PATCH /leads/:id/archive|unarchive`. Detail includes company, contact, activities, deals, tasks. |
| Companies | `POST/GET /companies`, `GET/PATCH/DELETE /companies/:id` (detail: contacts, leads, deals) |
| Contacts | `POST/GET /contacts` (filter `companyId`), `GET/PATCH/DELETE /contacts/:id` (detail: company, leads, deals, tasks, activities) |
| Deals | `POST/GET /deals` (filters `stage`, `assignedToId`, `leadId`, `companyId`, `contactId`, `archived`), `GET/PATCH/DELETE /deals/:id`, `PATCH /deals/:id/archive|unarchive`. Detail includes `stageHistory`, tasks, activities. |
| Tasks | `POST/GET /tasks` (filters `status`, `assignedToId`, `leadId`, `contactId`, `dealId`, `upcoming=true`, `overdue=true`), `GET/PATCH/DELETE /tasks/:id` |
| Activities | `POST/GET /activities` (filters `leadId`, `dealId`, `contactId`, `type`), `GET/DELETE /activities/:id` |
| Dashboard | `GET /dashboard?from=<ISO>&to=<ISO>` |
| AI | `POST /ai/leads/:id/summary`, `POST /ai/leads/:id/email-draft` (optional `{ instructions }`) |

Enums: `Role` ADMIN/SALES_REPRESENTATIVE · `LeadStatus` NEW/CONTACTED/QUALIFIED/
CONVERTED/LOST · `LeadSource` WEBSITE/REFERRAL/SOCIAL_MEDIA/OTHER · `Priority` LOW/MEDIUM/HIGH · `DealStage` NEW_OPPORTUNITY/IN_DISCUSSION/
PROPOSAL/NEGOTIATION/WON/LOST · `TaskStatus` PENDING/COMPLETED/CANCELLED ·
`ActivityType` NOTE/CALL/EMAIL/MEETING.

## Ownership rules (backend-enforced)

- **ADMIN** sees and manages everything, including user management.
- **SALES_REPRESENTATIVE** sees only leads/deals/tasks assigned to them, plus
  companies/contacts/activities related to that work (or created by them).
  Reps are always assigned their own new leads/deals/tasks and cannot assign
  work to others. Accessing another rep's record returns `403`.
- Deactivated users cannot log in, and existing tokens stop working immediately
  (the JWT strategy re-loads the user on every request).

## Automation & transactions

- When a lead transitions to `QUALIFIED` (including being created as QUALIFIED),
  exactly one follow-up task is created, due in 2 days, assigned to the lead owner.
  Duplicate prevention is in the database: `Task.automationKey` is unique
  (`lead-qualified:<leadId>`) and the task is upserted in the same transaction as
  the status change. Lead create/update responses include `automationTaskCreated`.
- Deal creation and every stage change write a `DealStageHistory` row in the same
  transaction as the deal write.

## Dashboard

DB-driven and role-scoped: `totalLeads`, `leadsByStatus`, `leadsBySource`,
`totalCompanies`, `totalContacts`, `openDeals { count, pipelineValue }`,
`dealsByStage`, `wonDeals { count, value }`, `tasks { pending, overdue,
upcomingNext7Days, byStatus }` (plus flat `pendingTasks`/`overdueTasks`),
`perRep[]`, and the echoed `range`. `from`/`to` filter leads by creation date and
won value by the stage-history transition into WON; open pipeline and task counts
are current snapshots.

## AI endpoints

Server-side AI calls with two providers: Gemini (`GEMINI_API_KEY`, optional
`GEMINI_MODEL`) and OpenRouter (`OPENROUTER_API_KEY`, optional `OPENROUTER_MODEL`,
default a `:free` model). `AI_PROVIDER` picks the primary (`gemini` default);
if it has no key or its call fails, the backend automatically falls back to the
other configured provider, so a free-tier limit on one does not break the demo.
The prompt contains only the lead's CRM data and instructs the model not to invent
facts. Summary returns `{ leadId, summary, generatedAt }`; email draft returns an
editable `{ leadId, subject, body, generatedAt }` — **nothing is ever sent**.
No key configured → `503`; provider error/timeout/empty response → graceful `502`
(after fallback, if the other provider is configured).
Ownership is checked before any AI call.

## Tests

```bash
npm test        # Jest unit + integration-style tests (Prisma/AI providers mocked, no DB needed)
npm run build   # nest build -> dist/
```

Covered: auth login/logout/deactivation, ownership 403s and list scoping,
DTO validation, QUALIFIED automation idempotency, deal stage history,
AI success/failure with mocks, Gemini/OpenRouter error mapping and provider fallback, and full HTTP wiring
(guards, pipes, error shape, list contract) via supertest.
