# API Documentation

Base URL (local): `http://localhost:4000/api`
Base URL (live): `https://ai-powered-crm-backend.onrender.com/api`

Interactive Swagger documentation is available at `/api/docs` on the
backend. All endpoints except login require a JWT bearer token from
`POST /auth/login`. Admins can access all records; sales representatives
only access assigned or related records.

## Auth

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/auth/login` | Log in, returns JWT token and user |
| POST | `/auth/logout` | Log out |
| GET | `/auth/me` | Current logged-in user |

## Users (admin only)

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/users` | Create user |
| GET | `/users` | List users |
| GET | `/users/:id` | User detail |
| PATCH | `/users/:id` | Edit user |
| PATCH | `/users/:id/activate` | Activate user |
| PATCH | `/users/:id/deactivate` | Deactivate user |
| DELETE | `/users/:id` | Delete user |

## Leads

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/leads` | Create lead |
| GET | `/leads` | List leads (search, status/source/owner filters, pagination) |
| GET | `/leads/:id` | Lead detail with deals, tasks, activities |
| PATCH | `/leads/:id` | Edit lead (Qualified triggers automation) |
| PATCH | `/leads/:id/archive` | Archive lead |
| PATCH | `/leads/:id/unarchive` | Restore lead |
| DELETE | `/leads/:id` | Delete lead |

## Companies

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/companies` | Create company |
| GET | `/companies` | List companies |
| GET | `/companies/:id` | Company detail with related records |
| PATCH | `/companies/:id` | Edit company |
| DELETE | `/companies/:id` | Delete company |

## Contacts

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/contacts` | Create contact |
| GET | `/contacts` | List contacts |
| GET | `/contacts/:id` | Contact detail |
| PATCH | `/contacts/:id` | Edit contact |
| DELETE | `/contacts/:id` | Delete contact |

## Deals

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/deals` | Create deal |
| GET | `/deals` | List deals (search and stage filter) |
| GET | `/deals/:id` | Deal detail with stage history |
| PATCH | `/deals/:id` | Edit deal / change stage (history recorded) |
| PATCH | `/deals/:id/archive` | Archive deal |
| PATCH | `/deals/:id/unarchive` | Restore deal |
| DELETE | `/deals/:id` | Delete deal |

## Tasks

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/tasks` | Create task |
| GET | `/tasks` | List tasks (status, upcoming, overdue filters) |
| GET | `/tasks/:id` | Task detail |
| PATCH | `/tasks/:id` | Edit task / change status |
| DELETE | `/tasks/:id` | Delete task |

## Activities

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/activities` | Add activity note |
| GET | `/activities` | List activities |
| GET | `/activities/:id` | Activity detail |
| DELETE | `/activities/:id` | Delete activity |

## Dashboard

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/dashboard` | Metrics, lead status counts, pipeline, per-representative summary (optional date range) |

## AI

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/ai/leads/:id/summary` | Generate AI lead summary |
| POST | `/ai/leads/:id/email-draft` | Generate editable AI email draft |

AI calls run only on the backend. OpenRouter is the primary provider
(`openrouter/free`) with Gemini as automatic fallback. Drafts are
returned for review and are never sent automatically.
