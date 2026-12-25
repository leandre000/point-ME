# Handover

Written 26 December 2026 for the owner. Everything under "What was tested" was run, and the result was read. Anything not run is under "Not finished".

## 1. Status

**READY as a test site. NOT READY for real users.**

People can go from posting a job to reviewing it, on the web and through the live API. Real users have to wait for accounts that only you can open: SMS, MTN MoMo, paid hosting, a Kinyarwanda review and the data protection steps. They are listed in [BLOCKERS](BLOCKERS.md).

## 2. Where it is

| Part | Address |
|---|---|
| Web app | https://pointme-web-pi.vercel.app |
| Staff page | https://pointme-web-pi.vercel.app/admin |
| API health | https://pointme-api-staging.onrender.com/health/ready |
| Android app | https://github.com/leandre000/point-ME/releases/tag/android-test |
| Code | https://github.com/leandre000/point-ME |

**Install the app:** open the Android link on the phone, download `pointme-test.apk`, open it, and allow installs from your browser when Android asks. There is no iPhone build, because that needs a paid Apple account.

The free API sleeps after 15 minutes. The first request then takes about a minute.

## 3. Test accounts

| Role | Phone number |
|---|---|
| Staff | 0780000001 |
| Client | 0780000002 |
| Worker (plumber) | 0780000003 |
| Second worker | 0780000004 |
| Worker whose payment is declined | 0780000009 |

There are no passwords. All of these use one sign-in code, which is not in the repository:

1. Open https://dashboard.render.com and choose `pointme-api-staging`.
2. Open **Environment** and show the value of `SANDBOX_CODE`.
3. Sign in with a number above and that code.

Use a private window for each role, so that you can be a client and a worker at once. The site does not send any SMS. Every other number is refused.

## 4. What was tested

| What | How | Result |
|---|---|---|
| Rules and settings | 32 unit tests | All passed |
| API with a real PostgreSQL | 28 tests: every role, wrong role, bad input, double send, expired session, two accepts at once, declined payment, erasure | All passed |
| Web app in Chromium | 5 journeys at phone and desktop width: client, worker and staff from request to review and report, paywall and declined payment, offline, wrong code, language switch | All passed |
| Accessibility on the web | axe, WCAG 2.2 AA, on every screen those journeys stop on | No violations |
| Live API, full core flow | `scripts/smoke.mjs`, 28 checks with four accounts | All passed, after the final deploy |
| Live web app, full core flow | The same checks sent through the website and its cookies, plus 8 pages, 37 in all | All passed. The public pages were also opened in a browser. |
| Android app | Release build on an Android 14 emulator against the live API. Client: sign in, send a job, cancel one, accept an offer, chat, finish, review. Worker: sign in, offer, match, finish, account, sign out. Offers and messages arrived live. | All passed |
| Speed (NF-01) | 50 people at once on the production container, 512 MB and 1 CPU, on GitHub | 95% of requests under 13 ms. The goal is 500 ms. |
| Restore (NF-04) | Encrypted backup of 5,004 people and 10,002 jobs, restored to an empty database | Same counts, 2 seconds |
| Logs (NF-06) | Read the live API logs after a full run | Only method, path, status and time. No phone numbers, codes, tokens or messages. |
| Security | CodeQL, secret scan of the full history, package audit at high level | Nothing found |

On the live website, the signed-in screens were not opened by hand in a browser. The browser tests cover them on an identical copy.

On the emulator, these mobile parts were not used: adding a photo, reporting a problem, editing a worker profile, exporting data and deleting an account. The server side of all five is tested, and so are the matching web screens for reports and worker profiles.

## 5. Not finished

**Pretend on the test site**

- SMS: only the listed numbers can sign in (B1).
- Payments: a stand-in approves them, and declines numbers ending in 9. The MTN MoMo code has never talked to MTN (B2).
- Photos are kept in the database, not in Cloudflare R2 (B3).
- Job drafts use built-in rules. No AI model is connected.

**Missing**

- Alerts on a locked phone. Alerts show inside the apps only (B4).
- Nightly backups, so NF-04 is only half met: restore works, but the free plan keeps 6 hours of history (B10).
- Error tracking (B9) and an uptime monitor (NF-03, B5).

**Not checked**

- A real phone, and the 3-second opening time in NF-02 (B7).
- iPhone. The code is shared, but it was never built or run.
- Kinyarwanda and French by a native speaker (B6).
- Speed under load on Render itself. The load check ran in a container with the same memory on GitHub.
- A review by a lawyer (B8) or an outside security tester.

**Known and accepted**

- Two medium warnings for `minimatch`, a package that other packages bring in. It never handles what users type. Dependabot will offer the update.
- The Android file is signed with a test key, so the store will not accept it. Store builds use EAS (see [RUNBOOK](RUNBOOK.md)).

## 6. What to do next, in order

1. Try the core flow yourself with two private windows, then on your own Android phone.
2. Turn on two-step sign-in for GitHub, Render, Vercel and Neon.
3. Start the slow applications now: data protection registration and lawyer review (B8), and the MTN MoMo merchant account (B2).
4. Ask a native speaker to correct the Kinyarwanda text (B6).
5. Open the SMS account and test on MTN and Airtel (B1).
6. Set up R2 for photos and nightly backups (B3, B10), then Expo for phone alerts (B4).
7. Time the app on two low-cost phones (B7).
8. Before the first real user: move to paid hosting (B5), use a new empty database, new secrets and `APP_ENV=production`, and do one real payment.
