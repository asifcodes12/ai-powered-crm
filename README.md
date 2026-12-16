# AI-Powered CRM & Sales Management App

A full-stack CRM for a small sales team. It manages leads, companies, contacts, deals, follow-up tasks, activity notes, dashboard metrics, and AI-assisted lead summaries/email drafts.

**Live demo:** https://ai-powered-crm-murex.vercel.app
**Backend API:** https://ai-powered-crm-backend.onrender.com/api

## Documentation

- [Architecture](docs/ARCHITECTURE.md) — layers, request flow, security, deployment
- [Development phases](docs/PHASES.md) — how the project was built phase by phase
- [API documentation](docs/API.md) — every REST endpoint by module
- [Database ERD](docs/ERD.md) — tables and relationships

## Development phases

This project was built in phases, not as one single block:

1. **Foundation** — Next.js frontend, NestJS backend, PostgreSQL + Prisma schema, migrations, seed data
2. **Authentication and roles** — JWT login, bcrypt, Admin vs Sales Representative, backend ownership checks
3. **Core CRM records** — leads with search/filters/pagination, companies, contacts
4. **Sales pipeline** — deals with stages and stage history, tasks, activity notes
5. **Dashboard** — database-driven metrics, date filter, real-data graphs
6. **AI assistance** — lead summaries and editable email drafts from the backend only
7. **Automation, docs and tests** — Qualified-lead follow-up automation, Swagger, Jest tests
8. **Professional UI** — top pill navigation, Kanban deals board, dashboard graphs
9. **Deployment** — GitHub, Render backend, Vercel frontend, Neon PostgreSQL

See [docs/PHASES.md](docs/PHASES.md) for the full phase breakdown.

## Technology

- Frontend: Next.js + TypeScript + Tailwind CSS
- Backend: NestJS + TypeScript REST API
- Database: PostgreSQL
- ORM: Prisma
- API documentation: Swagger/OpenAPI at `http://localhost:4000/api/docs`
- Tests: Jest
- AI: Gemini and/or OpenRouter API, called only from the backend, with automatic fallback between providers

## Main features

- Login/logout with seeded admin and sales representative accounts
- Admin and Sales Representative roles enforced in the backend
- Admin user creation and activate/deactivate controls
- Leads with search, filters, server-side pagination, archive/delete, related deals/tasks/activities
- Companies and contacts with related-record detail pages
- Deals pipeline table with stage history
- Follow-up tasks with upcoming and overdue views
- Database-driven dashboard with date filter and per-representative summary
- AI lead summary generation/regeneration
- Editable AI sales email draft (never sent automatically)
- Automation: when a lead becomes **Qualified**, one follow-up task is created automatically; a unique automation key prevents duplicates

## Prerequisites

- Node.js 20 or newer
- PostgreSQL database (local PostgreSQL, Docker PostgreSQL, Neon, Supabase, Railway, or another PostgreSQL provider)
- Optional for AI features: a Gemini API key from Google AI Studio and/or a free OpenRouter API key (openrouter.ai)

## 1. Configure the backend

```bash
cd backend
cp .env.example .env
npm install
```

Edit `backend/.env`:

```env
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/crm_sales?schema=public"
JWT_SECRET="replace-with-a-long-random-secret"
PORT=4000
CORS_ORIGIN="http://localhost:3000"
GEMINI_API_KEY=""
AI_PROVIDER="openrouter"
GEMINI_MODEL="gemini-2.5-flash"
OPENROUTER_API_KEY=
OPENROUTER_MODEL="openrouter/free"
```

`AI_PROVIDER` chooses the primary AI provider (`gemini` by default, or `openrouter`). Set one or both of `GEMINI_API_KEY` / `OPENROUTER_API_KEY`: if the primary has no key or its call fails (for example a free-tier limit), the backend automatically falls back to the other provider. Keys are optional for running the CRM, but at least one is required for live AI summary/email generation. Never commit `.env` or expose keys in the frontend.

## 2. Create database tables and seed business data

From `backend/`:

```bash
npx prisma migrate dev
npm run prisma:seed
```

The seed creates professional sample business records for local use. Re-running it updates the seeded names and notes without deleting records you created yourself.

## 3. Run the backend

```bash
cd backend
npm run start:dev
```

Backend API: `http://localhost:4000/api`  
Swagger docs: `http://localhost:4000/api/docs`

## 4. Configure and run the frontend

In a second terminal:

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

Frontend: `http://localhost:3000`

`frontend/.env.local` should contain:

```env
NEXT_PUBLIC_API_URL="http://localhost:4000/api"
```

## Test accounts

These accounts are created by the seed script for local demonstration only:

| Role | Email | Password |
| --- | --- | --- |
| Asif Ali (Admin) | `admin@crm.local` | `Admin123!` |
| Ahmed Khan (Sales Representative) | `rep@crm.local` | `Rep123!` |
| Sara Malik (Sales Representative) | `rep2@crm.local` | `Rep123!` |

Change/remove test accounts before any real deployment.

## Tests and builds

```bash
cd backend
npm test
npm run build

cd ../frontend
npm run build
```

## Project structure

```text
crm-sales-app/
  backend/          NestJS API, Prisma schema/migrations/seed, Jest tests
  frontend/         Next.js + Tailwind user interface
  docs/ERD.md       Database entity-relationship diagram
  README.md
```

## Security notes

- Passwords are hashed with bcryptjs.
- JWT authentication protects API routes.
- Role and record-ownership checks are enforced in backend services.
- Request DTOs are validated on the server.
- Secrets stay in environment variables; only `.env.example` files are committed.
- AI output is shown for user review and does not change CRM records or send email automatically.

## Presentation flow

1. Log in as Admin and show the dashboard.
2. Create/search/filter a lead and assign it to a representative.
3. Change the lead to **Qualified** and show the automatically created follow-up task.
4. Open the lead detail, add an activity note, generate an AI summary, and create/edit an AI email draft.
5. Create or move a deal through pipeline stages and show stage history.
6. Complete a task and return to the dashboard metrics.
7. Log in as a representative and show that only assigned records are visible.
