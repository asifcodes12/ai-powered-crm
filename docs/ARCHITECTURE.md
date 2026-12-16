# Architecture

AI-Powered CRM is a full-stack sales management application built with the
stack recommended in the assignment requirements.

## Live deployment

- Frontend: https://ai-powered-crm-murex.vercel.app (Vercel)
- Backend API: https://ai-powered-crm-backend.onrender.com (Render)
- Database: PostgreSQL on Neon (Singapore)
- Repository: https://github.com/asifcodes12/ai-powered-crm

## Technology

| Layer | Technology | Purpose |
| --- | --- | --- |
| Frontend | Next.js + TypeScript + Tailwind CSS | Pages, forms, dashboard graphs, Kanban deals board |
| Backend | NestJS + TypeScript | REST API, authentication, business rules |
| Database | PostgreSQL | Relational storage for CRM records |
| ORM | Prisma | Type-safe database access, migrations, seed data |
| API docs | Swagger / OpenAPI | Interactive API documentation at `/api/docs` |
| Tests | Jest | Backend unit and integration tests |
| AI | OpenRouter (primary), Gemini (fallback) | Lead summaries and editable email drafts, backend only |

## How a request flows

1. The user opens a Next.js page in the browser.
2. The page calls the backend REST API with the JWT login token.
3. A NestJS controller receives the request and validates the input (DTO).
4. The service layer checks the user's role and record ownership.
5. Prisma translates the operation into SQL and runs it on PostgreSQL.
6. The backend returns JSON and the page renders it.

Example: when a lead status changes to **Qualified**, the leads service
creates one follow-up task automatically. A unique automation key prevents
duplicate tasks for the same event.

## Backend modules

- `auth` — login, logout, current user, JWT issuing
- `users` — admin user management, activate/deactivate
- `leads` — lead CRUD, search, filters, pagination, archive
- `companies` — company records with related leads, contacts and deals
- `contacts` — people at customer companies
- `deals` — sales pipeline, stage changes, stage history
- `tasks` — follow-up tasks, upcoming and overdue views
- `activities` — notes and activity timeline
- `dashboard` — database-driven metrics and date filter
- `ai` — lead summary and email draft generation

## Security

- Passwords are hashed with bcryptjs; plain passwords are never stored.
- JWT tokens protect API routes. `JWT_SECRET` signs the tokens.
- Admin sees all records. A sales representative only sees assigned or
  related records; ownership is enforced in the backend, not just hidden
  in the frontend.
- Secrets live in environment variables (`.env` locally, hosting dashboard
  in production). Only `.env.example` files are committed.
- AI keys are used only by the backend. AI output is shown for review and
  never sends email or changes CRM records automatically.

## Project structure

```text
crm-sales-app/
  frontend/   Next.js app (pages, components, API client)
  backend/    NestJS API, Prisma schema, migrations, seed, tests
  docs/       ERD, architecture, phases and API documentation
  README.md   Setup and demo instructions
```
