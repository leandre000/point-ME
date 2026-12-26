# Handover

Written 26 December 2026 for the owner. Everything under "What was tested" was run, and the result was read. Anything not run is under "Not finished".

## 1. Status

**READY as a test site. NOT READY for real users.**

People can go from posting a job to reviewing it, on the web and through the live API. Real users have to wait for accounts that only you can open: an email sender, MTN MoMo, paid hosting, the store accounts, a Kinyarwanda review and the data protection steps. They are listed in [BLOCKERS](BLOCKERS.md).

## 2. Where it is

| Part | Address |
|---|---|
| Web app | https://pointme-web-pi.vercel.app |
| Staff page | https://pointme-web-pi.vercel.app/admin |
| API | https://pointme-api-staging.onrender.com |
| API health | https://pointme-api-staging.onrender.com/health/ready |
| Android app, direct download | https://github.com/leandre000/point-ME/releases/download/android-test/pointme-test.apk |
| How to install it, with a QR code | https://pointme-web-pi.vercel.app/get |
| Code | https://github.com/leandre000/point-ME |

This is the only API that is deployed. It is the build that real users would get, but it runs in test mode (`APP_ENV=staging`), because payments are pretend and test accounts share a code.

**Install the app:** open the download link on the phone, open the file, and allow installs from your browser when Android asks. iPhone users can add the website to their home screen.

The free API sleeps after 15 minutes. The first request then takes about a minute. The website's public pages do not wait for it. Signed-in screens say "PointMe is waking up" and keep what was typed.

## 3. Test accounts

| Role | Email address |
|---|---|
| Staff | staff@pointme.test |
| Client | client@pointme.test |
| Worker (plumber) | worker@pointme.test |
| Second worker | worker2@pointme.test |

There are no passwords. All of these use one sign-in code, which is not in the repository:

1. Open https://dashboard.render.com and choose `pointme-api-staging`.
2. Open **Environment** and show the value of `SANDBOX_CODE`.
3. Sign in with an address above and that code. These addresses do not exist, so nothing is ever sent to them.

Use a private window for each role, so that you can be a client and a worker at once. Until you add an email key (B13), every other address is refused.

## 4. What is new in this round

- **Sign in** with an email code or Google. No SMS, no passwords. A phone number is optional and only typed.
- **Any local job:** a grouped list of services, search in three languages, and an honest answer when nobody is near, with "Tell me when someone joins". Childcare, medical care, passenger transport and security are left out until you approve them.
- **Website:** "Post a job" and a service search come first, the Android app second. No invented reviews, numbers or partners.
- **Complete app:** profile with photo, settings, privacy, signed-in devices, blocking, my data, a first start of at most three steps, and a weekly summary for workers.
- **Help assistant** on the website and in the app: 20 written answers in three languages, free, on the person's own device. Danger always shows 112 first.
- **Kinyarwanda:** one sheet for a fluent speaker, and a script that puts approved corrections in. The build stops if a text is missing in any language.
- **Storage:** photos and voice notes can move to a private Neon bucket, with a nightly encrypted backup in a second Neon project. Both wait for keys.
- **Speed:** public pages do not wait for the server, and limits are checked on every pull request.

What I recommend next, and which paid plans to take when, is in the [roadmap](ROADMAP.md). What each screen shows while loading, empty, broken or offline is in [SCREENS](SCREENS.md).

## 5. What was tested

| What | How | Result |
|---|---|---|
| Rules and settings | 161 unit tests: 120 shared rules, 36 server, 5 for the Kinyarwanda sheet | All passed |
| API with a real PostgreSQL | 70 tests: every role, every way to sign in, email limits, devices, blocking, who can hear a voice note or see a photo, wrong role, bad input, double send, two accepts at once, declined payment, erasure. Files are tested against a real S3 server. | All passed |
| Web app in Chromium | 14 journeys: public pages at phone and desktop width in three languages, help assistant, sleeping server, client, worker and staff from request to review and report, voice note, hire again, paywall and declined payment, offline, wrong code, account and privacy | All passed |
| Accessibility on the web | axe, WCAG 2.2 AA, on every screen those journeys stop on | No violations |
| Live API, full core flow | `scripts/smoke.mjs`, 39 checks with four accounts | All passed after the last deploy of the API |
| Live web app, full core flow | The same checks sent through the website and its cookies, plus 13 pages and files, 54 in all | All passed. The public pages were also opened in a browser. |
| Android app | Release build on an Android 14 emulator against the live API. Client: sign in, send a job, cancel one, accept an offer, chat, finish, review, save the worker, ask them by name for the next day. Worker: sign in, offer, match, finish, account, sign out. Offers and messages arrived live. | All passed |
| iPhone app | Release build on a simulator with Xcode 26: first start, language, answer from the API, typing | All passed |
| Speed (NF-01) | 50 people at once on the production container, 512 MB and 1 CPU, on GitHub | 95% of requests under 13 ms. The goal is 500 ms. |
| Speed with a full city | 50,000 people, 20,000 workers and 200,000 jobs in a throwaway database on a laptop | The slowest screen, "jobs near you", needed 137 ms. All others needed under 30 ms. No new index was needed. |
| Speed of the public pages (NF-10) | `scripts/speed.mjs`: a phone four times slower than the laptop, on slow mobile internet, the middle of three runs | Score 93 to 99, main content after 0.8 to 1.1 s, almost no movement, answer to a tap within 80 ms. Before this round: 88 to 95, with movement up to 0.09. |
| Restore (NF-04) | Encrypted backup of 5,004 people and 10,002 jobs, restored to an empty database | Same counts, 2 seconds |
| Logs (NF-06) | Read the live API logs after a full run | Only method, path, status and time. No phone numbers, codes, tokens or messages. |
| Security | CodeQL, secret scan of the full history, package audit and review, server image scan | The new scans found 36 holes in tools inside the image, and one package. All are fixed, and nothing at high level is left. |

On the live website, the signed-in screens were not opened by hand in a browser. The browser tests cover them on an identical copy.

On the emulator, these mobile parts were not used: adding a photo, reporting a problem, editing a worker profile, exporting data and deleting an account. The server side of all five is tested, and so are the matching web screens for reports and worker profiles.

## 6. Not finished

**Pretend on the test site**

- Email: only the listed test addresses can sign in until you add the Brevo key (B13). No real email has been sent yet.
- Google: built and tested up to Google's own page. Nobody has signed in with it on the live site (B14).
- Payments: the live site uses MTN's sandbox, which moves no real money. A refused payment was tested with our stand-in only, not with MTN. On 26 December 2026 the owner ran `scripts/momo-sandbox.mjs` and MTN's sandbox approved a test payment. The same day the live API took its first payment through MTN's sandbox: 3,500 RWF for a monthly plan, recorded as `momo` and paid. Real payments still need a merchant account (B2).
- Photos and voice notes are kept in the database until you add the two keys for the bucket (B3).
- Job drafts and the help assistant use built-in rules. No AI model is connected. Read D52 before you set `AI_PROVIDER`, `AI_API_KEY` and `AI_MODEL`.

**Missing**

- Alerts on a locked phone. Alerts show inside the apps only (B4).
- Nightly backups, so NF-04 is only half met: restore works, but the free plan keeps 6 hours of history (B10).
- Error tracking (B9). The uptime check runs four times a day, which is too few to prove NF-03 (B5).

**Not checked**

- A real phone, and the 3-second opening time in NF-02 (B7).
- A voice note was never recorded on a real phone. The emulator's microphone is simulated.
- iPhone: the app builds and opens on an iPhone simulator, reaches the API and accepts typing. Signing in, jobs, maps and photos and voice notes were never tried there, and it has never run on a real iPhone (B12).
- Kinyarwanda and French by a native speaker (B6).
- Speed under load on Render itself. The load check ran in a container with the same memory on GitHub.
- A review by a lawyer (B8) or an outside security tester.

**Known and accepted**

- Five medium warnings: two for `minimatch` and three for `css-what`. Both come with the mobile app's packages. Neither handles what users type. Dependabot will offer the update.
- The Android file is signed with a test key, so the store will not accept it. Store builds use EAS (see [RUNBOOK](RUNBOOK.md)).

## 7. What to do next, in order

1. Try the core flow yourself with two private windows, then on your own Android phone.
2. Turn on two-step sign-in for GitHub, Render, Vercel and Neon.
3. Start the slow applications now: data protection registration and lawyer review (B8), and the MTN MoMo merchant account (B2).
4. Ask a native speaker to correct the Kinyarwanda text (B6).
5. Add the Brevo key and the Google client, then sign in each way yourself (B13, B14).
6. Open a Google Play account and start its 14-day test with 12 people (B11). Then Apple, if you want iPhone (B12).
7. Add the keys for the photo bucket and the nightly backup (B3, B10), then Expo for phone alerts (B4).
8. Time the app on two low-cost phones (B7).
9. Before the first real user: move to paid hosting (B5), use a new empty database, new secrets and `APP_ENV=production`, and do one real payment.
