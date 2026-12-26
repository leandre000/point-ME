# Tasks

Newest state first. After a break, read this file, `DECISIONS.md` and `git log`.

| # | Task | Done when | SRS | State |
|---|---|---|---|---|
| 1 | Import the kit, set up CI | CI passes on `main` | NF-09 | Done |
| 2 | Close the API gaps | Every API requirement has a test | FR-01 to FR-55 | Done |
| 3 | Deploy API and database | `/health/ready` answers, migrations ran | NF-08 | Done |
| 4 | Web journeys in three languages | Every role can finish its journey | FR-05 to FR-55 | Done |
| 5 | Deploy the web app | Public pages and the gateway answer | NF-08 | Done |
| 6 | Core flow on the live API | `scripts/smoke.mjs` passes | All core FRs | Done |
| 7 | Mobile journeys | Type check and bundle pass | FR-05 to FR-51 | Done |
| 8 | Browser tests with accessibility checks | CI job `browser` passes | NF-05 | Done |
| 9 | Load check and restore drill | CI job `drill` passes | NF-01, NF-04 | Done |
| 10 | Installable Android app | CI job `apk` gives an APK | All mobile FRs | Done |
| 12 | Hire again, choose a day, price guide, share with a friend | API, browser and emulator tests pass | FR-60 to FR-64 | Done |
| 13 | New public site, icons and motion | axe passes at phone and desktop width | FR-65 | Done |
| 14 | Ready for the stores | Bundle, target and permission checks pass, iPhone build opens | - | Done up to what needs paid accounts: B11, B12 |
| 15 | Pipeline: image scan, package review, uptime check | They run on GitHub | NF-03, NF-09 | Done |
| 16 | Labour and materials apart in a price | API, browser and emulator tests pass | FR-66 | Done on the web, app in review |
| 17 | Voice note instead of writing | API, browser and emulator tests pass | FR-67 | Done on the web, app next |
| 18 | Sign in by phone, email or Google | API, browser and emulator tests pass, and the owner signed in each way | FR-68 to FR-71 | In progress. Needs B13 and B14 |
| 11 | Final review against the SRS | `TRACEABILITY.md` is true, `HANDOVER.md` written | All | Done. What is left needs the owner: see `BLOCKERS.md` |
