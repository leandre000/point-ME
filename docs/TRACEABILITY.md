# Traceability

Every requirement in the [SRS](06-software-requirements-specification.md), where it lives and what checks it.

- **API** means `apps/api/test/flow.e2e-spec.ts`, run on a real PostgreSQL database.
- **Browser** means `apps/web/e2e/journeys.spec.ts`, run in Chromium.
- **Live** means `scripts/smoke.mjs`, run against the deployed API.
- **Emulator** means `apps/mobile/e2e`, the Android app on an emulator against the live API.
- **Unit** means a `*.spec.ts` or `*.test.ts` file beside the code.

## Accounts

| ID | Priority | Status | Code | Check |
|---|---|---|---|---|
| FR-01 | Must | Done. Real email and Google proven on 26 December 2026. | `api/src/auth` | API, Browser, Live |
| FR-02 | Must | Done | `api/src/auth` | API: five wrong guesses in parallel, single use |
| FR-03 | Must | Done | `api/src/auth` | API: resend limit |
| FR-04 | Must | Done | `api/src/auth` | API, Live |
| FR-05 | Must | Done | `api/src/jobs`, web and mobile sign-in | Browser |
| FR-06 | Must | Done | `api/src/users` | API |
| FR-07 | Must | Done | `api/src/users` | API: erasure, blocked during a job |
| FR-08 | Must | Built in all three languages. Needs a native review (B6). | `shared/src/i18n.ts` | Unit: no missing text. Browser: language switch |

## Jobs

| ID | Priority | Status | Code | Check |
|---|---|---|---|---|
| FR-10 | Must | Done | `api/src/ai`, `shared` | API, Unit, Browser, Live |
| FR-11 | Must | Done | `web/src/app/app/new`, `mobile/src/app/new.tsx` | Browser |
| FR-12 | Must | Done | `api/src/ai`, both "new job" screens | API |
| FR-13 | Must | Done | `shared` schemas | API |
| FR-14 | Must | Done | `api/src/maintenance` | API: housekeeping |
| FR-15 | Should | Done | `api/src/jobs` | API: limit held under load |
| FR-16 | Must | Alerts are stored and shown. Push needs B4. | `api/src/jobs`, `api/src/alerts` | API |
| FR-17 | Must | Done | `api/src/jobs` | API, Live |
| FR-18 | Should | Done | `api/src/jobs/photos.ts` | API, Live |

## Offers and matching

| ID | Priority | Status | Code | Check |
|---|---|---|---|---|
| FR-20 | Must | Done | `api/src/jobs`, offer forms | API, Browser, Live |
| FR-21 | Must | Done | `api/src/jobs` | API, Live |
| FR-22 | Must | Done | `api/src/jobs` | API: skills and own job |
| FR-23 | Must | Done | `api/src/jobs` | API: verified trades |
| FR-24 | Must | Done | `api/src/jobs` | API, Live: two accepts at once |
| FR-25 | Must | Done | `api/src/jobs` | API, Live |

## Work, chat and reviews

| ID | Priority | Status | Code | Check |
|---|---|---|---|---|
| FR-30 | Must | Done | `api/src/jobs` | API, Live |
| FR-31 | Must | Done | `api/src/realtime`, `api/src/jobs` | API, Browser |
| FR-32 | Must | Done | `api/src/jobs` | API: both finish at the same moment. Live |
| FR-33 | Must | Done | `api/src/jobs` | API, Live |
| FR-34 | Must | Done | `api/src/jobs` | API: cancel after matching |

## Plans

| ID | Priority | Status | Code | Check |
|---|---|---|---|---|
| FR-40 | Must | Done | `shared` `needsPlan`, `api/src/billing` | API, Unit, Browser |
| FR-41 | Must | Done | `api/src/jobs` | API |
| FR-42 | Must | Done | `api/src/billing` | API |
| FR-43 | Must | Done with the sandbox. MoMo code has never run against MTN (B2). | `api/src/billing`, `integrations` | API, Browser: declined payment |
| FR-44 | Must | Done | `api/src/billing` | API |
| FR-45 | Must | Done | `api/src/billing` | API |
| FR-46 | Must | Done | `mobile/src/app/index.tsx`, `profile.tsx` | Emulator: `apps/mobile/e2e/worker.yaml` |

## Safety and staff

| ID | Priority | Status | Code | Check |
|---|---|---|---|---|
| FR-50 | Must | Done | `api/src/jobs` | API, Browser, Live |
| FR-51 | Must | Done | Safety panel in web and mobile | Browser screenshot |
| FR-52 | Must | Done | `api/src/admin` | API, Live |
| FR-53 | Must | Done | `api/src/admin` | API |
| FR-54 | Must | Done | `api/src/admin` | Browser, Live |
| FR-55 | Must | Done | `audit_logs` trigger | API: refused even with direct database access |

## Quality

| ID | Status | Check |
|---|---|---|
| NF-01 | Met in a container the size of the free plan: 95% of requests under 13 ms with 50 people. Not measured on Render. | `scripts/load.mjs` |
| NF-02 | Not checked on phones (B7). The free API also sleeps (B5). | None |
| NF-03 | Blocked: needs paid hosting and a closer monitor (B5) | `uptime.yml`, four times a day |
| NF-04 | Done. A backup every night, restored the same night. | Restore drill in `.github/workflows/drill.yml` |
| NF-05 | Checked on the web. Mobile was reviewed in code and emulator pictures. | Browser: axe WCAG 2.2 AA on every screen |
| NF-06 | Done | Log review on the live API |
| NF-07 | Done | Unit: `config.spec.ts` |
| NF-08 | Done | Vercel and Render force HTTPS, and HSTS is sent |
| NF-09 | CI runs on every pull request | `.github/workflows/ci.yml` |
| NF-10 | Checked on every pull request | `scripts/speed.mjs`, CI job `browser` |
| NF-11 | Done | Unit: `slow.spec.ts`. Browser: "a sleeping server" |
| NF-10 | Done | Events only cause a reload |

## Hire again and trust

| ID | Priority | Status | Code | Check |
|---|---|---|---|---|
| FR-60 | Should | Done | `api/src/users`, person page, client home | API, Browser, Live, Emulator |
| FR-61 | Should | Done | `api/src/jobs` `checkAsked` | API: strangers, wrong trade, privacy. Browser, Live, Emulator |
| FR-62 | Should | Done | `shared` `createJobSchema`, both "new job" screens | API: limits. Unit, Browser, Live, Emulator |
| FR-63 | Should | Done. Until a trade has 10 finished jobs, no price is suggested (D40). | `api/src/jobs` `price` | API |
| FR-64 | Should | Done | Job screens in web and mobile | Browser: no phone number or place in the text |
| FR-65 | Must | Done. Kinyarwanda and French need a native review (B6). | `web/src/app/get`, `help`, `delete-account` | Browser, Live |
| FR-66 | Should | Done | `shared` `createOfferSchema`, offer forms, job screens | Unit, API: limits and older apps. Browser, Live, Emulator |
| FR-67 | Should | Done | `api/src/jobs/voice.ts`, `components/voice.tsx` in both apps | Unit: files cleaned and refused. API: who can hear it at each stage. Browser, Live, Emulator |
| FR-68 | Must | Done. Proven with a real email. | `api/src/integrations/code-email.ts` | Unit |
| FR-69 | Should | Built. Needs the owner's Google client: B14. | `api/src/auth`, `GoogleService`, `web/src/app/login/google` | Unit: token checks. API: one-time answers, forged and stolen ones refused. Browser: reaches Google |
| FR-70 | Should | Done | `api/src/auth` `addContact`, `addGoogle` | API: taken contacts, mixed-up codes. Browser |
| FR-71 | Must | Done | `needsContact` | API, Browser |
| FR-72 | Must | Done | `users.sharedWithSuspended`, staff page | API |
| FR-73 | Must | Done | `api/src/integrations/email-budget.ts` | API |
| FR-74 | Must | Done | `shared/src/catalog.ts` | Shared: search and drafting in three languages. Browser: any service |
| FR-75 | Must | Done | `shared/src/domain.ts` `checkNeeded`, `api/src/admin` | API: licence, staff only, wrong service |
| FR-76 | Should | Done | `api/src/users/waits.ts` | API: once, near only, only who may answer, forgotten after 90 days. Browser |
| FR-77 | Must | Done | `api/src/common/catalog.ts` | API: older app sees and saves |
| FR-78 | Should | Done | `web/src/components/site/service-search.tsx`, `web/src/proxy.ts` | Browser: website |
| FR-79 | Should | Done | `api/src/users/face.ts`, `users.profile`, `shared/src/i18n.ts` `hoursText` | API: details, one clean photo, older app keeps the hours. Browser: account |
| FR-80 | Must | Done | `api/src/auth` `sessions`, `signOutOthers`, `api/src/common/auth.ts` | API: works at once, not for strangers, survives a renewal. Browser: account |
| FR-81 | Must | Done | `api/src/users/blocks.ts`, `api/src/jobs` | API: both directions, agreed job goes on. Browser: account |
| FR-82 | Should | Done | `api/src/alerts` | API: silenced, still listed, agreed job never silenced. Browser: account |
| FR-83 | Should | Done | `api/src/maintenance` `remind` | API: once, not for jobs agreed late, hidden from older apps |
| FR-84 | Must | Done | `web/src/app/app/account/privacy`, `mobile/src/app/privacy.tsx` | API: export and erase. Browser: account |
| FR-85 | Should | Done | `shared/src/help.ts`, `web/src/components/help`, `mobile/src/app/help.tsx` | Shared: help assistant. Browser: help assistant. Emulator: signin |
| FR-86 | Must | Done | `shared/src/help.ts`, `api/src/integrations` `helpTopic` | Shared: no amounts. API: refuses an answer that is not ours, off by default |
| FR-87 | Must | Done | `scripts/kinyarwanda.mjs`, `docs/kinyarwanda-review.csv` | Script tests: missing text, lost names, refused corrections. CI: check |
| FR-88 | Must | Done | `api/src/support/support.ts`, `web/src/app/contact`, `mobile/src/app/contact.tsx` | API: help requests. Browser: support. Emulator: signin opens the form |
| FR-89 | Must | Done | `support.ts` `sendWaiting`, `email-budget.ts` `roomForSupport` | API: keeps the request when the email fails, leaves half of the emails |
| FR-90 | Must | Done | `api/src/support/email-text.ts` | Unit: emailText. API: email without the number |
| FR-91 | Must | Done | `web/src/app/app/account/requests`, `mobile/src/app/requests.tsx` | API: own requests only. Browser: support |
| FR-92 | Must | Done | `web/src/app/admin/support` | API: inbox for staff only. Browser: support |
| FR-93 | Must | Done | `shared/src/roles.ts`, `api/src/common/auth.ts` `Needs`, `api/src/admin/staff.ts`, `web/src/app/admin` | API: a rule for every staff route. Browser: staff pages |
| FR-94 | Must | Done | `api/src/common/roles.ts`, `auth.ts` `enter` | API: only the named address, always keeps one. Unit: config |
| FR-95 | Must | Done | `common/auth.ts` `Fresh`, `web/src/components/staff/confirm.tsx` | API: sign-in from the last 30 minutes. Browser: staff pages |
| FR-96 | Must | Done | `audit_logs` and its trigger | API: audit log unchangeable, roles |
| FR-97 | Must | Done | `api/src/admin/staff.ts` | API: shows staff what they need |
| FR-98 | Must | Done | `api/src/problems`, `api/src/common/error-filter.ts`, `web/src/lib/problem.ts`, `mobile/src/lib/problem.ts`, `web/src/app/admin/system` | API: errors. Browser: an error on a page reaches staff |
| FR-99 | Must | Done | `api/src/problems/problems.ts` `watch` | API: warns once an hour |
| FR-100 | Should | Done, off | `api/src/config.ts` `PLANS_FREE`, `api/src/billing/billing.ts`, `web/src/app/plan` | API: plans are free. Unit: config |
| FR-101 | Should | Done | `shared/src/themes.ts`, `web/src/lib/look.ts`, `mobile/src/lib/look.tsx` | Shared: contrast and earlier choices. Browser: appearance. Phone: `signin.yaml` |
| FR-102 | Must | Done | `shared/src/alerts.ts`, `api/src/alerts/alerts.ts`, `web/src/lib/alert-link.ts`, `mobile/src/lib/alert-open.ts` | Shared: where an alert leads. API: marks one alert as read. Browser: client, worker and staff |
| FR-103 | Should | Done | `web/src/components/help/ask-pim.tsx`, `mobile/src/components/ask-pim.tsx`, `mobile/src/lib/pim.ts` | Browser: ask Pim. Phone: `signin.yaml` |
| FR-104 | Should | Done | `shared/src/help.ts`, `web/src/components/help/person.tsx`, `mobile/src/app/help.tsx` | Shared: help assistant. Browser: ask Pim. Phone: `signin.yaml` |
| FR-105 | Should | Done | `api/src/users/earnings.ts`, `web/src/components/progress.tsx`, `mobile/src/components/progress.tsx` | API: earnings. Browser: earnings and level. Phone: `worker.yaml` |
| FR-106 | Should | Done | `shared/src/domain.ts` `levelSteps`, `firstStep`, the same two components | Shared: levels. Browser: earnings and level. Phone: `worker.yaml` |
| FR-107 | Must | Done | `api/src/checks/checks.ts`, `web/src/app/app/verify`, `mobile/src/app/verify.tsx`, `components/id-notice.tsx` on both | API: checks. Browser: get verified. Phone: `worker.yaml` |
| FR-108 | Must | Done | `api/src/checks/checks.ts`, `web/src/components/staff/checks.tsx` | API: checks, staff rules. Browser: get verified, staff pages |
| FR-109 | Must | Done | `api/src/profiles`, `web/src/app/app/work/details`, `web/src/components/profile.tsx`, `mobile/src/app/details.tsx`, `mobile/src/app/person` | API: profiles. Browser: work profile. Phone: `worker.yaml` |
| FR-110 | Must | Done | `api/src/profiles/profiles.ts`, `web/src/app/app/endorse` | API: profiles, strangers. Browser: work profile |
| FR-111 | Must | Done | `api/src/profiles/profiles.ts`, `web/src/app/p` | API: profiles. Browser: work profile |
| FR-112 | Must | Done | `api/src/profiles/profiles.ts`, `web/src/app/admin/endorsements` | API: profiles, staff rules |
| FR-113 | Must | Done, switched off | `api/src/invites`, `web/src/app/app/invite`, `web/src/app/i`, `mobile/src/app/invite.tsx` | API: invites. Browser: invites. Phone: `worker.yaml` |
| FR-114 | Must | Done, switched off | `api/src/common/invites.ts`, `inviteDiscount` in `shared/src/invites.ts`, `web/src/app/gold` | API: invites. Browser: invites |
| FR-115 | Must | Done | `api/src/invites/invites.ts`, `web/src/app/admin/invites` | API: invites, staff rules. Browser: invites |
| FR-116 | Should | Done | `api/src/jobs/jobs.ts`, `web/src/app/app/work`, `mobile/src/components/job-filters.tsx` | API: layout. Browser: finding work. Phone: `worker.yaml` |
| FR-117 | Must | Done | `search` in `api/src/users/users.ts`, `web/src/app/app/find`, `mobile/src/app/find.tsx` | API: layout. Browser: finding work. Phone: `client.yaml` |
| FR-118 | Should | Done | `web/src/app/app/page.tsx`, `mobile/src/app/(tabs)/jobs.tsx` | Browser: finding work |
| FR-119 | Should | Done | `web/src/components/sides.tsx` | Browser: finding work |
| FR-120 | Should | Done | `shared/src/pins.ts`, `near-map.tsx` in web and mobile | Unit: pins. Browser: maps. Phone: `worker.yaml` |
| FR-121 | Should | Done | `near-map.tsx` in web and mobile | Browser: maps |
| FR-122 | Must | Done | `shared/src/areas.ts`, `web/src/components/map.tsx`, `mobile/src/components/place.tsx` | Unit: neighbourhoods. Browser: maps |
| FR-123 | Should | Done | `directionLinks` in `shared/src/pins.ts` | Unit: directions. Not yet opened on a real phone |
| FR-124 | Must | Done | `near-map.tsx` in web and mobile | Browser: maps |
| FR-125 | Must | Done | `MembersOnly` in `api/src/common/auth.ts`, `web/src/app/app/layout.tsx`, `mobile/src/app/_layout.tsx` | API: staff. Browser: staff pages. Phone: `staff.yaml` |
| FR-126 | Must | Done | `api/src/admin/today.ts`, `web/src/app/admin/page.tsx` | API: staff. Unit: staff words. Browser: staff pages |
| FR-127 | Should | Done | `api/src/admin/staff.ts`, `csv.ts`, `web/src/components/staff/table.tsx` | API: staff. Unit: csv. Browser: staff pages |
| FR-128 | Must | Done | `reasonSchema` in `shared/src/schemas.ts`, `web/src/components/staff/confirm.tsx` | API: roles, checks, profiles, invites. Browser: staff actions, support, get verified |
| FR-129 | Should | Done | `mobile/src/components/staff/today.tsx`, `support.tsx`, `reports.tsx` in `mobile/src/app/(tabs)` | Phone: `staff.yaml` |
| FR-130 | Must | Done | `lockText` in `shared/src/alerts.ts` | Unit and API: alerts |
| FR-131 | Must | Partly | `mobile/src/app/_layout.tsx`, `alert-open.ts` | Phone: `alerts.yaml`, `iphone-end.yaml`. Not on a real phone (B4) |
| FR-132 | Must | Built | `mobile/src/lib/device.ts`, `settings.tsx` | Needs a real phone (B4) |
| FR-133 | Must | Done | `web/src/app/security`, `web/src/app/.well-known` | Browser: public pages |
| FR-134 | Must | Done | `api/src/billing/billing.ts`, `PaymentGateway` in `integrations.ts` | API: payments |
| FR-135 | Must | Done | `web/src/components/offer-form.tsx`, `mobile/src/components/offer-box.tsx` | Browser: get verified |
| FR-136 | Must | Done | Every `<form>` in `apps/web` | Browser: public pages |
| FR-137 | Must | Done | `web/src/lib/theme.tsx`, `web/src/components/theme-list.tsx`, `mobile/src/app/display.tsx`, `shared/src/themes.ts` | Unit: contrast of every pair. Browser: "theme". Phone: `signin.yaml` |
| FR-138 | Must | Done | `web/src/components/top-bar.tsx`, `web/src/lib/tabs.ts`, `web/src/components/leave.tsx`, `mobile/src/components/tab-bar.tsx` | Browser: "navigation". Phone: `worker.yaml`, `iphone-worker.yaml` |
| FR-139 | Must | Done | `shared/src/complaint.ts`, `shared/src/help-rules.ts`, `web/src/components/help/complaint.tsx`, `mobile/src/components/complaint.tsx` | Shared: help assistant, `test/pim-questions.ts`. Browser: ask Pim |
| FR-140 | Must | Done | `api/src/support/support.ts`, `shared/src/support.ts`, `web/src/app/app/account/requests/`, `mobile/src/app/requests.tsx`, `mobile/src/app/request/[number].tsx` | API: shows a request by its number to its owner only. Shared: my requests. Browser: support |
| FR-141 | Must | Done | `api/src/auth/passwords.ts`, `api/src/auth/staff-door.ts`, `shared/src/password.ts`, `web/src/components/password.tsx`, `web/src/components/staff/door.tsx`, `mobile/src/components/password.tsx`, `mobile/src/components/staff/door.tsx` | API: passwords. Shared: passwords. Browser: passwords, staff actions |
| FR-142 | Must | Done | `api/src/billing/gold.ts`, `web/src/app/gold`, `mobile/src/app/(tabs)/profile.tsx` | API: gold. Browser: Gold |
| FR-143 | Must | Done | `tellOthers` in `api/src/jobs/jobs.ts`, `shared/src/gold.ts`, `GoldBadge` in both `components/ui.tsx`, `api/src/support/support.ts` | API: gold. Shared: gold, themes |
| FR-144 | Must | Done | `api/src/billing/gold.ts`, `web/src/app/admin/gold` | API: gold, roles. Browser: Gold |
| FR-145 | Should | Done | `mobile/src/components/new-version.tsx`, `web/src/app/get` | Shared: ratings. Browser: rating |
| FR-146 | Should | Done | `api/src/ratings/ratings.ts`, `rate.tsx` in both apps | API: ratings. Browser: rating. Phone: end |
| FR-147 | Must | Done | `api/src/ratings/ratings.ts`, `web/src/app/admin/ratings` | API: ratings, roles. Browser: rating |
