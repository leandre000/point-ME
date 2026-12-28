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
| 16 | Labour and materials apart in a price | API, browser and emulator tests pass | FR-66 | Done |
| 17 | Voice note instead of writing | API, browser and emulator tests pass | FR-67 | Done |
| 18 | Sign in by email or Google | API, browser and emulator tests pass, and the owner signed in each way | FR-68 to FR-71 | Done. The owner signed in both ways on 26 December 2026 |
| 20 | Phase 1 of the free version: email and Google only, typed contact number | API, browser and emulator tests pass, live check passes | FR-01, FR-71 to FR-73 | In progress: server and website, then the app |
| 21 | Phase 2: photos and voice notes in Neon storage, nightly backup | Copy checked, one restore done | NF-04 | Done. Live since 26 December 2026 |
| 22 | Phase 3: any local job | Catalogue, search and older apps tested | FR-74 to FR-77 | Built, app 1.3.0 |
| 23 | Phase 4: website | Screens checked at 360, 768 and 1280 px | FR-78 | Built |
| 24 | Phase 5: complete the app | Every screen has its five states (`SCREENS.md`) | FR-79 to FR-84 | Server and website built, then app 1.4.0 |
| 25 | Phase 6: help assistant | Free answers in three languages | FR-85, FR-86 | Built, app 1.5.0 |
| 26 | Phase 7: Kinyarwanda review sheet | Import script tested, CI fails on a missing text | FR-08, FR-87 | Built. The review itself needs a person (B6) |
| 27 | Phase 8: speed, pipeline, documents | Budgets checked in CI | NF-01, NF-02, NF-09 to NF-11 | Built |
| 28 | Final brief, phase 1: simple landing page | One question, one pin, checked at 360, 768 and 1280 px in three languages | FR-78 | Built |
| 29 | Final brief, phase 2: natural Kinyarwanda | Every text reviewed, word list written, nothing cut off | FR-08 | Built. The approval itself needs a person (B6) |
| 30 | Final brief, phase 3: app design and themes | Contrast test passes for every theme | FR-79 | Built, app 1.6.0 |
| 31 | Final brief, phase 4: help and support requests | A visitor can ask for help and staff can answer | FR-85, FR-88 to FR-92 | Built, app 1.7.0 |
| 32 | Final brief, phase 5: roles and admin | Every admin route refuses every wrong role | FR-93 to FR-97 | Built |
| 33 | Final brief, phase 6: security, logs, pipeline | Threat list with tests | FR-98, FR-99, NF-03, NF-09 | Done, app 1.8.0 |
| 34 | Final brief, phase 7: full journey, launch preparation | `LAUNCH.md` is honest | FR-100 | Done, app 1.8.1. The answer is "not yet": see `LAUNCH.md` |
| 11 | Final review against the SRS | `TRACEABILITY.md` is true, `HANDOVER.md` written | All | Done. What is left needs the owner: see `BLOCKERS.md` |

## The eleven phases (from 27 December 2026)

One branch and one pull request for each phase. State: **Built** means tested by us, **Owner** means it waits for the owner, **Open** means not started.

| Phase | Task | State |
|---|---|---|
| 0 | Hidden-code guard, every check, "before" pictures | Built |
| 1 | Three themes: White, Green, Dark. White for everyone new | Built |
| 1 | Every alert opens the right place, also from a locked phone | Built. The tap on a real locked phone is tested in phase 10 |
| 1 | Read when opened, "Mark all as read", Today and Earlier, a kind word when the job is gone | Built |
| 1 | No "Ask a question" before signing in. "Contact support" stays | Built |
| 2 | One floating button "Ask Pim", never in the way | Built |
| 2 | Panel with greeting, suggestions for the page, and "Talk to a person" | Built |
| 3 | Card "Earned" with days, periods and the list of finished jobs | Built |
| 3 | Card "Your level" with a checklist, and one next step when all is zero | Built |
| 4 | "Get verified" page and booking a time and place | Built |
| 4 | Staff confirm, both are reminded, meeting places set by the super admin | Built. The super admin still has to add the first place |
| 5 | Profile order, experience, skills, certificates | Built |
| 5 | Endorsements by private link, approval, hiding, reporting | Built |
| 5 | Profile strength, public page, privacy, export and deletion | Built |
| 6 | Invite link and code, points record, badges | Built, then replaced by the discount on Gold (FR-114) |
| 6 | Abuse checks, staff review, the switch (off) | Built. **Owner**: approve the cost, then switch it on in Staff, Invites |
| 7 | Three columns on the website, one purpose for each tab in the app | Built |
| 7 | Job filters and saved jobs, post again, search in three languages | Built |
| 8 | Map with groups, list and map views, "Search this area" | Built |
| 8 | Place picker, directions, list when the map fails | Built. Directions on a real phone: Phase 10 |
| 9 | Staff dashboard as its own product, on the website and small in the app | Built |
| 9 | Staff accounts cannot act as members, tables with filters and export | Built |
| 10 | Alerts on a locked phone: private words, taps, permission at a useful moment | Built. **Owner**: keys for Firebase and Expo (B4) |
| 10 | iPhone simulator: the full journey with its own server | Built. A real iPhone is still not tested |
| 10 | Real phones: lab run prepared, `PHONE-TEST.md` | **Owner**: key for the lab, and 15 minutes with your phone (B7) |
| 10 | OWASP lists, ZAP scan, page to report a problem, brief for an expert | Built. An outside expert has not looked yet |
| 11 | Ten payment cases against a stand-in for MTN, and MTN's test numbers by hand | Built |
| 11 | Dependabot: four of five updates taken, one refused because of its licence (D135) | Built |
| 11 | Full journey as client, worker, endorser and staff, in three languages and three themes | Built |
| 11 | Documents, and "go" or "not yet" | Built. The answer is "not yet": see `LAUNCH.md` |

## The next eleven phases (from 28 December 2026)

One branch and one pull request for each phase. **Open** means not started.

| Phase | Task | State |
|---|---|---|
| 1 | Themes that change at once, in every page, tab and bar. Settings, Display, Theme | Built |
| 2 | One clean navbar, every page belongs to one tab, "Sign out of PointMe?" | Built |
| 3 | Pim on every page, better answers, 60 test questions for each language | Built |
| 4 | My requests: a page for each number, search, filters, cancel | Built |
| 5 | Email and password, forgot password, a password for the staff area | Built |
| 6 | PointMe Gold | Built |
| 7 | Invite friends, save on Gold | Built, off. **Owner**: approve the cost, then switch it on in Staff, Invites |
| 8 | Get the app, rate PointMe | Built. Later, once the app is in Google Play: ask with its own review window, everyone the same way |
| 9 | Kiswahili | Open |
| 10 | The phone on the landing page | Open |
| 11 | Test and release | Open |
