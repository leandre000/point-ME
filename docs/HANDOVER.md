# Handover

Written 27 December 2026 for the owner. Everything under "What was tested" was run, and the result was read. Anything not run is under "Not finished".

## 1. Status

**READY as a test site. NOT READY for real users.** The short lists of what is ready, what waits for you and what can go wrong are in [LAUNCH](LAUNCH.md).

## 2. Where it is

| Part | Address |
|---|---|
| Web app | https://pointme-web-pi.vercel.app |
| Staff pages | https://pointme-web-pi.vercel.app/admin |
| API health, with the release that runs | https://pointme-api-staging.onrender.com/health/ready |
| Android app, direct download | https://github.com/leandre000/point-ME/releases/download/android-test/pointme-test.apk |
| How to install it, with a QR code | https://pointme-web-pi.vercel.app/get |
| Code | https://github.com/leandre000/point-ME |

**Install the app:** open the download link on the phone, open the file, and allow installs from your browser when Android asks. iPhone users can add the website to their home screen.

The free API sleeps after 15 minutes. The first request then takes about a minute. The website's public pages do not wait for it.

## 3. Test accounts

| Role | Email address |
|---|---|
| Staff | staff@pointme.test |
| Client | client@pointme.test |
| Worker (plumber) | worker@pointme.test |
| Second worker | worker2@pointme.test |

These accounts have no password. Press **Email me a code**. All of them use one sign-in code: open https://dashboard.render.com, choose `pointme-api-staging`, then **Environment**, and show `SANDBOX_CODE`. The addresses do not exist, so nothing is ever sent to them. The tests delete and make the client's account again and again.

Real people can sign in with their own email address or with Google. While the Google app is in testing, only the addresses you listed there can use Google.

You are the super admin: sign in with your own address, then open the staff pages. The first time you choose a staff password there, after a code by email. Choose it yourself and tell nobody. Only you can give someone a staff role ([RUNBOOK](RUNBOOK.md#make-someone-staff)).

## 4. What is new in this round

- **Landing page:** one question, one button, one pin.
- **Kinyarwanda:** every text reviewed for natural wording, with a word list. No text is marked as approved, because that takes a person.
- **App:** three themes (White, Green, Dark), a bottom bar, and a job page that shows the next step first.
- **Help and support:** searchable help, requests with a number, and an inbox for staff.
- **Roles:** super admin, admin, support and reviewer. Every staff action that matters asks for a reason and is written down for good.
- **Security, logs and pipeline:** errors are collected without personal data, a System page, a check for hidden code, and a live check after every merge. `main` accepts only commits with green checks, from everyone, and cannot be rewritten.
- **Launch:** plans can be made free (`PLANS_FREE`, off), and production is prepared as a file and a workflow. Nothing was created.

What I recommend next, and which paid plans to take when, is in the [roadmap](ROADMAP.md).

## 5. What was tested

| What | How | Result |
|---|---|---|
| Rules and settings | 137 tests of the shared rules, 42 of the server, 8 of the scripts | All passed |
| API with a real PostgreSQL | 98 tests: every role on every staff route, every route with an ID as a stranger, sign-in, limits, two accepts at once, payments, erasure | All passed |
| Web app in Chromium | 19 journeys at 360 and 1280 px, with axe (WCAG 2.2 AA) on every screen they stop on | All passed |
| The whole journey on the test site, three languages, light, dark and a slow connection | `apps/web/e2e-live` | All three passed on 27 December 2026 |
| Android 14 emulator against the test site | Both roles from job to review, voice note, themes. In three languages: sign up, support request and its answer, report, data, delete | All nine passed on 27 December 2026 |
| Live API and website | `scripts/smoke.mjs` after every merge | All passed |
| Paying for a plan on the test site | A worker buys the weekly plan through MTN's sandbox, inside the live journey | Paid on 27 December 2026. No real money moved |
| Common attacks on the test site, from outside | `scripts/attack.mjs` after every merge: 39 checks, among them made-up tokens, forms on other websites, hidden files, broken input and guessing codes | All passed on 27 December 2026. Guessing stopped after 48 tries |
| iPhone app | Release build on a simulator: first start, language, answer from the API, typing | All passed |
| Speed | 90 points or more on a slowed-down phone, on every pull request. 95% of API requests under 500 ms with 50 people at once | All passed |
| Backup and restore | The backup of 26 December, restored to an empty database the same night | 6 people and 314 jobs before, the same after |
| Going back one release | Website: put back one release on the test site and forward again on 27 December 2026, each in under a minute. Server: the release before, run on the newest database on a test computer, passed all 41 checks. The button in Render was not tried | The older release worked, and so did going forward |
| Sign-in with a real email and with Google | The owner, 26 December 2026 | Both seen in the server log |

## 6. Not finished

**Pretend on the test site:** payments use MTN's sandbox, which moves no real money. The help assistant and job drafts use written rules, not an AI model.

**Missing:** alerts on a locked phone (B4). They show inside the app.

**Not checked**

- A real phone. A voice note was never recorded on one (B7).
- iPhone beyond the first screen (B12).
- Kinyarwanda and French by a native speaker (B6).
- A review by a lawyer (B8) or an outside security tester.

**Known and accepted:** see the end of [THREATS](THREATS.md). The Android file is signed with a test key, so a store will not accept it (B11).

## 7. What to do next, in order

1. Read the GitHub security log for 27 December, 02:28 UTC, and remove the token or app it names (B15 in [BLOCKERS](BLOCKERS.md)).
2. Read [LAUNCH](LAUNCH.md) and start the slow things now: MTN, the lawyer, the data protection office, the Kinyarwanda reader, Google Play.
3. Try the app on your own phone and tell me what feels wrong.
4. When you say yes to paid hosting, I set up production.
