# CRM Sales — Frontend

Next.js 15 (App Router) + TypeScript + Tailwind CSS.

## Run

```bash
cp .env.example .env.local   # set NEXT_PUBLIC_API_URL if needed
npm install
npm run dev                  # http://localhost:3000
npm run build                # production build
```

Default API base: `http://localhost:4000/api` (`NEXT_PUBLIC_API_URL`).

Test logins (shown on the login page): `admin@crm.local / Admin123!`,
`rep@crm.local / Rep123!`.

## Structure

- `src/lib/api.ts` — API client, token in `localStorage`, list/response normalizers, archive helper.
- `src/lib/auth.tsx` — auth context (`/auth/login`, `/auth/me`), admin check.
- `src/lib/types.ts` — enums (lead status/source/priority, deal stage, task status), formatters.
- `src/components/ui.tsx` — shared buttons, modal, confirm, pagination, loading/empty/error states.
- `src/components/*Form.tsx` — create/edit forms with validation for leads, companies, contacts, deals, tasks.
- `src/app/login` — split-screen login page with test accounts.
- `src/app/(app)/` — protected top-pill navigation + CRM Overview dashboard, leads (+detail with AI summary/email draft and activities), companies, contacts, Kanban deals, tasks, users (admin only).

## API assumptions

REST resources `/users /leads /companies /contacts /deals /tasks /activities`
with `{data,total,page,pageSize}` lists; `GET /dashboard?from&to`.
AI: `POST /ai/leads/:id/summary` and `POST /ai/leads/:id/email-draft`.
Archive: `PATCH /:resource/:id {archived:true}` with `POST /:id/archive` fallback.
