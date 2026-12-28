# Architecture

One repository, three apps and one shared package.

| Part | What it is | Runs on |
|---|---|---|
| `apps/api` | NestJS and TypeORM on PostgreSQL. All rules live here. | Render, Docker |
| `apps/web` | Next.js. Client, worker and staff pages, and plan sales. | Vercel |
| `apps/mobile` | Expo and React Native. Client and worker journeys. | Android APK |
| `packages/shared` | Validation, job rules, text in three languages, design tokens | Imported by all three |

The mobile app calls the API directly. The browser calls the web app's `/api` gateway, which keeps tokens in httpOnly cookies and passes requests on.

## API modules

| Module | Owns |
|---|---|
| `auth` | Phone codes, short access tokens, rotating refresh tokens |
| `users` | Profile, worker profile, nearby workers, export and erasure |
| `jobs` | Posting, offers, matching, completion, chat, reviews, reports, photos, voice notes |
| `billing` | Plans, checkout, payment confirmation |
| `alerts` | Stored alerts, sent by push in the reader's language |
| `realtime` | Socket.IO events. They only say "reload" and never carry a decision. |
| `admin` | Recording what staff saw, reports, suspension, staff record |
| `checks` | Meetings for ID checks: asking, booking, reminders, meeting places |
| `maintenance` | Expiry, late payments and data retention, every ten minutes |
| `integrations` | Email, payment, SMS (off), push, storage and drafting, each behind one class |

## Data

`users` 1:1 `worker_profiles`. `jobs` belong to a client and, once matched, a worker. `offers`, `messages`, `reviews`, `reports`, `job_photos` and `job_voices` belong to a job. `payments` create `subscriptions`. `alerts` belong to a user. `audit_logs` cannot be changed or deleted: a database trigger refuses it.

The schema changes only through migrations in `apps/api/src/db/migrations`. A test checks that the entities and migrations agree.

## Roles

| Action | Client of the job | Matched worker | Other worker | Staff |
|---|---|---|---|---|
| See an open job, approximate place and photos | Yes | Yes | Yes | No |
| Hear the voice note | Always | While matched | While the job is open, with a worker profile | No |
| See the exact place and phone number | Own place always, worker's phone while matched | While matched | No | Phone numbers in a report |
| See offers | All | Own | Own | No |
| Accept an offer | Yes | No | No | No |
| Read and send messages | While matched | While matched | No | No |
| Confirm done, review, report | Yes | Yes | No | No |
| Close a job under review, suspend, confirm an ID check | No | No | No | Yes |

A person can be a client and a worker with one account. Staff is a flag set in the database, never through the API.

## Job lifecycle

| From | To | Who |
|---|---|---|
| open | matched | The client accepts an offer |
| open | cancelled | The client |
| open | expired | Time: 2, 12 or 72 hours |
| matched | completed | Both sides confirm |
| matched | cancelled | Either side |
| matched | disputed | Either side reports a problem |
| disputed | completed or cancelled | Staff |

Changes go through `canTransition` while the job row is locked, so two people acting at once cannot both succeed. Expiry is one conditional update.

## Main routes

All routes start with `/v1` and need a token unless marked public. Errors are `{ code, message, requestId }`. The apps translate `code`. In development the full contract is at `/docs`.

| Area | Routes |
|---|---|
| Public | `GET /health`, `GET /health/ready`, `GET /v1/site`, `POST /auth/otp`, `/auth/verify`, `/auth/refresh`, `/auth/logout` |
| Account | `GET PATCH DELETE /me`, `GET /me/export`, `PUT /me/worker`, `POST DELETE /me/push-tokens` |
| People | `GET /workers/nearby`, `GET /people/:id` |
| Jobs | `POST /ai/draft-job`, `POST /jobs`, `GET /jobs/mine`, `GET /jobs/nearby`, `GET /jobs/:id` |
| Job actions | `POST /jobs/:id/offers`, `/offers/:offerId/accept`, `/done`, `/cancel`, `/reviews`, `/messages`, `/photos`, `/voice` |
| Safety | `POST /reports` |
| Plans | `GET /billing/plans`, `POST /billing/checkout`, `POST /billing/payments/:id/confirm` |
| Alerts | `GET /alerts`, `POST /alerts/read` |
| Staff | `GET /admin/stats`, `/reports`, `/workers/pending`, `/audit`, `POST /admin/reports/:id/resolve`, `/admin/workers/:id/verify`, and in `admin/staff.ts`: people, jobs, payments, services, staff, health. Roles: `common/roles.ts` |

## Safe to repeat

- Posting a job carries a `requestKey`. A repeat returns the first job.
- Checkout continues a payment that is still waiting.
- Confirming a payment many times adds one plan.
- "Done" from the same side twice changes nothing.
