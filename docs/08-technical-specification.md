# Technical specification

Stack, services, database, API and settings

## Stack

| Layer | Choice | Version in the lockfile |
|---|---|---|
| Language | TypeScript | 6.0 |
| Backend | NestJS on Node.js 22 | 12.7 |
| Database access | TypeORM | 1.1 |
| Database | PostgreSQL | 17 in development |
| Website | Next.js, React, Tailwind CSS | 16.5, 19.3, 4.3 |
| Mobile | React Native with Expo and Expo Router | 0.88, SDK 58 |
| Maps | MapLibre with OpenFreeMap tiles | |
| Live updates | Socket.IO | 4.8 |
| Validation | Zod, shared by all apps | 4.6 |
| Repository | pnpm workspaces and Turborepo | 11, 2.11 |
| Tests | Vitest and Supertest | 5.1 |
| Lint | Oxlint | 1 |

TypeScript 7 is out, but some tools here do not support it yet. Stay on 6.0 until Expo and NestJS both do.

## Folders

```
pointme/
  apps/api        NestJS backend
  apps/web        Next.js website and staff page
  apps/mobile     Expo app
  packages/shared Rules, validation, design tokens, translations
  infra, scripts  Local database, backup, restore, GitHub setup
  docs            These documents in Markdown
  .github         CI, security, backup, templates
  render.yaml     API hosting
```

## Services and what is free

Checked on 24 December 2026. Free plans change, so look again before relying on one.

| Need | Start with | Free allowance | When to pay |
|---|---|---|---|
| Website | Vercel Hobby | Personal, non-commercial use only | Before the pilot |
| API | Render Free | 750 hours a month. Sleeps after 15 minutes and takes about a minute to wake. | Before the closed test |
| Database | Neon Free | 1 GB and 100 compute hours for each project | At 70% of either |
| Files | Neon Object Storage | 5 GB in each project | Over 5 GB |
| Email | Resend | 3,000 a month, 100 a day | Over 100 a day |
| Backup email | Brevo | 300 a day | Rarely |
| Push | Expo push service | No charge that we found | |
| Maps | OpenFreeMap | Free public service | If it becomes unreliable, host the tiles |
| Email codes | Brevo | 300 emails a day | When more than about 240 codes a day are sent |
| Payments | MTN MoMo | Sandbox | A percentage of each payment |
| Google Play | Developer account | None | USD 25 once |

**Why Neon and not Render's database?** Render's free database is deleted 30 days after it is created.

**Why Neon and not MinIO, SeaweedFS or R2?** The first two are software you must host and protect yourself. SeaweedFS is used on your own computer and in the tests. R2 works with the same code, but asks for a card.

**Why not Supabase or Neon for sign-in?** Either would work. Keeping sessions in NestJS avoids tying every user account to one host.

> 100 compute hours is about 400 hours at Neon's smallest size, not a full month. The health check never touches the database, so the database can sleep. Do not add a pinger that keeps it awake.

## Database

| Table | Holds | Protected by |
|---|---|---|
| users | Phone, name, language, staff flag, suspension | Unique phone, sign-in email and Google account, each optional |
| worker_profiles | Skills, base, range, ID check date, totals | One for each user |
| meeting_places | Name, neighbourhood, directions, days and hours | Switched off, never deleted |
| id_checks | Wished time and place, agreed time and place, staff member | One open for each worker. Nothing about the document |
| experiences, certificates | What a worker says about past work and training | At most 10 of each. Staff can mark a certificate as seen |
| endorsements | How they know the worker, skills, note, state | One for each pair of people. Waiting until the worker decides |
| endorsement_reports | Who reported what, and why | One for each person and endorsement |
| invite_rules | The switch, the steps of the discount, and the monthly limit | One row at most. No row means off. The columns about points are for the release before |
| invites | Who invited whom, state, doubt | A person can be invited once |
| point_entries | Points given, taken back and used | Rows are only added. The database refuses a change |
| saved_jobs | Jobs a worker keeps for later | Goes with the account or the job |
| service_waits | Who wants to know when a service starts near them. Neighbourhood only | Many for each user, 90 days |
| user_photos | The photo on a profile. Kept like job photos, one for each user | One for each user |
| blocks | Who blocked whom | Many for each user, until unblocked or the account is deleted |
| jobs | Request, place, prices, state, confirmations | Index on state and place |
| offers | Price, arrival time, state | One for each worker and job |
| messages | Chat | Index on job and time |
| reviews | Stars and comment | One for each person and job, 1 to 5 only |
| payments | Plan, amount, state | Reference is the primary key |
| subscriptions | Start and end | One for each payment |
| gold_months | Price, discount, amount, state, start and end | Reference is the primary key. The end is also on the user, for the badge |
| app_ratings | Stars and comment about PointMe, the permission, and whether staff show it | One row for each person. It leaves with the account |
| gold_rules | The switch and the price | One row at most. No row means on, RWF 10,000 |
| reports | Reason, details, outcome | |
| otp_codes | Hashed code, tries, expiry | One for each phone number or email address |
| google_codes | What Google said about someone, for two minutes | One-time, hashed |
| refresh_tokens | Hashed token, session family | |
| passwords | Argon2id hash, whether it is long enough for a super admin, when it changed | One for each user. Never read together with the user |
| password_tries | Tries in the last quarter of an hour | Keyed hash of the address or the visitor |
| staff_devices | Phones and browsers where a super admin opened the staff pages | Hashed token, removed when the password changes |
| push_tokens | Device address for alerts | |
| audit_logs | Who did what, when | Never edited by the app |

Changes to tables are made only through migrations. A test fails if the code and the migrations disagree.

## API

Base address: /v1. Every route needs a token except sign-in and health. Interactive documentation runs at /docs in development.

| Method and path | Purpose |
|---|---|
| POST /auth/otp | Send a code |
| POST /auth/verify | Exchange a code for tokens |
| POST /auth/refresh | Renew a session |
| POST /auth/logout | End a session |
| GET, PATCH, DELETE /me | Read, change or erase my account |
| GET /me/export | Download my data |
| PUT /me/worker | Create or change my worker profile |
| POST /me/push-tokens | Register a device for alerts |
| GET /workers/nearby | Available workers in range |
| GET /people/:id | Public profile and reviews |
| POST /ai/draft-job | Turn plain words into a draft |
| POST /jobs | Post a job |
| GET /jobs/nearby, /jobs/mine, /jobs/:id | Read jobs |
| POST /jobs/:id/offers | Send or update an offer |
| POST /jobs/:id/offers/:offerId/accept | Choose a worker |
| POST /jobs/:id/done | Confirm the work is finished |
| POST /jobs/:id/cancel | Cancel |
| POST /jobs/:id/reviews | Review |
| GET, POST /jobs/:id/messages | Chat |
| POST /reports | Report a problem |
| GET /billing/plans | Prices |
| GET /public/gold | Whether Gold can be bought, and its price |
| GET, POST /billing/gold, POST /billing/gold/:id/confirm | The exact result before paying, start a payment, ask how it went |
| POST /billing/checkout | Start a payment |
| POST /billing/payments/:id/confirm | Check a payment |
| POST /files/presign | Get a link to upload a photo |
| GET /admin/stats, /admin/reports, /admin/workers/pending | Staff lists |
| GET, POST, DELETE /me/verification | My ID check: status and places, ask for a time, cancel |
| GET, PUT /me/profile, POST, PUT, DELETE /me/experiences, POST, DELETE /me/certificates | My work profile. Each answers with the whole profile |
| POST /me/endorse-link, GET, POST /endorse/:token | A new private link, and writing an endorsement with it |
| POST /me/endorsements/:id/show, /hide, POST /endorsements/:id/report | The worker decides what appears. Anyone who sees one can report it |
| PUT /me/public, GET /public/workers/:slug, /photo | Turn the public page on or off, and read it without signing in |
| GET /me/invites, POST /me/invites/claim, GET /public/invites/:code | My invites and my discount, saying who invited me, and the first name behind a code |
| GET /search, GET /me/saved-jobs, PUT and DELETE /me/saved-jobs/:id | Services and people by words, and the jobs a worker keeps. `/jobs/nearby` also takes `when` |
| GET /admin/checks | Requests and meetings, oldest first |
| POST /admin/checks/:id/book, /cancel | Agree a time and place, or cancel with a reason |
| GET, POST /admin/places, POST /admin/places/:id | Meeting places. Only the super admin changes them |
| POST /admin/workers/:id/verify | Record an ID check |
| POST /admin/workers/:id/licences/:service | Record that staff saw the licence for one service |
| POST /admin/reports/:id/resolve | Close a report. Needs a sign-in from the last 30 minutes |
| GET /admin/people, /admin/people/:id, /admin/jobs, /admin/services | Search and read. Support and up. No exact place, chat or description |
| POST /admin/people/:id/suspend, /restore | Admin and up, with a reason and a recent sign-in |
| GET, PUT /admin/gold, GET /admin/gold/members | Super admin only. A change needs a recent sign-in and a reason |
| GET, PUT /me/rating, POST /me/rating/ask, GET /public/ratings | My rating of PointMe, whether to ask now, and what may be public |
| GET /admin/ratings, GET /admin/ratings/comments, POST /admin/ratings/:id/show | Support reads. Showing or hiding a comment needs an admin and a reason |
| GET /admin/payments, /admin/audit, /admin/health | Admin and up. To read only |
| GET /admin/staff, POST /admin/people/:id/role | Super admin only |
| POST /support, GET /support/mine, POST /support/:id/messages | Help requests. The first works signed out |
| GET /admin/support, /admin/support/:id, POST .../reply, /note, /assign, /status | Support inbox. Support and up |
| GET /health, /health/ready | Is the server up, is the database reachable |

### Errors

Every error has the same shape. The request ID also appears in the server log.

```
{ "code": "PLAN_REQUIRED", "message": "You have finished your two free jobs...", "requestId": "..." }
```

| Status | Used for |
|---|---|
| 401 | Not signed in |
| 402 | Plan needed |
| 403 | Not allowed, ID check needed or suspended |
| 404 | Does not exist, or is not yours to see |
| 409 | Not possible in the current state |
| 422 | A field is wrong. Details name the field. |
| 429 | Too many tries |

### Live events

Connect with a token, then send **job:join** with a job ID. The server sends **offer:new**, **job:update** and **message**.

## Settings

| Setting | Meaning |
|---|---|
| DATABASE_URL, DATABASE_SSL | Database connection |
| JWT_SECRET, OTP_PEPPER | Signing secrets, made with openssl |
| WEB_PROXY_SECRET | Same on API and website, so limits apply to each visitor |
| BREVO_API_KEY, RESEND_API_KEY, EMAIL_FROM, EMAIL_DAILY_LIMIT | Sign-in codes and receipts |
| SANDBOX_EMAILS, SANDBOX_CODE | Test accounts, on the test site only |
| SMS_PROVIDER, AT_* | Off. Kept for later (D33). |
| GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, API_PUBLIC_URL | Sign in with Google. Without them the button is hidden. |
| PAYMENT_PROVIDER, MOMO_* | Plan payments |
| RESEND_API_KEY, BREVO_API_KEY, EMAIL_FROM | Email |
| S3_* | File storage |
| AI_PROVIDER, AI_API_KEY, AI_MODEL | Optional drafting model |
| API_URL | Used by the website server |
| EXPO_PUBLIC_API_URL | Used by the mobile app |

## Local setup

```
pnpm install
docker compose up -d
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
cp apps/mobile/.env.example apps/mobile/.env
pnpm db:migrate
pnpm db:seed
pnpm dev
```

The mobile app uses native maps, so it needs a development build and does not run in Expo Go. Use **pnpm --filter @pointme/mobile android** with Android Studio, or an EAS development build.
