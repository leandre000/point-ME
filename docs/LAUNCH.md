# Ready to launch?

**Not yet.** The product works from sign-up to a deleted account on the test site. Real people should not use it before the first five points under "Waiting for you" are done.

"Go" means that every point marked **before launch** is done. Nothing else has to change in the code.

## 1. Ready and tested

| What | How we know |
|---|---|
| The whole journey: sign up, post, offer, accept, chat, finish, review, report, ask for help, get an answer, download the data, delete the account | Run on the test site on 27 December 2026: Kinyarwanda in light on a slow connection, English in dark, French in light. All three passed |
| The same on Android | Two people on an Android 14 emulator against the test site, after every change to the app |
| Sign-in with an email code and with Google | One real sign-in each on 26 December 2026, seen in the server log |
| Paying for a plan | A worker bought the weekly plan on the test site through MTN's sandbox on 27 December 2026. No real money moved |
| Common attacks from outside | 39 checks against the live test site after every merge |
| Who may do what | A test calls every staff route with every role, and every route with an ID as a stranger |
| Backup and restore | The real backup of 26 December 2026, restored to an empty database: 6 people and 314 jobs before, the same after |
| Going back one release | Website: put back one release on the test site and forward again on 27 December 2026, each in under a minute. Server: the release before, run on the newest database on a test computer, passed all 41 checks. The button in Render was not tried |
| Speed of the public pages | Checked on every pull request on a slowed-down phone: 90 points or more, main content within 2.5 seconds |
| Accessibility | axe (WCAG 2.2 AA) on every screen the browser tests stop on, and a contrast test for every theme |
| Errors reach us | System page, and an email when errors rise |
| A production release needs you | GitHub asks you to approve. It refuses a release that did not pass everything |

## 2. Waiting for you

| # | What | Needed | Cost |
|---|---|---|---|
| 1 | Read the GitHub security log for 27 December, 02:28 UTC, and remove the token or app it names. The account is secured and the secrets are changed, but how someone got in is not known ([THREATS](THREATS.md)) | **Before launch** | Free |
| 2 | A fluent Kinyarwanda speaker reads the texts ([steps](BLOCKERS.md#kinyarwanda-step-by-step)) | **Before launch** | Free or a small fee |
| 3 | A lawyer reads the terms and the privacy page, and you register with the data protection office (B8) | **Before launch** | Fee |
| 4 | Say yes to paid hosting, then I set up production from `render.production.yaml`: its own server, database, bucket and secrets (B5) | **Before launch** | Monthly |
| 5 | Payments: MTN's answer (B2), or decide to open with plans free (`PLANS_FREE=true`) | **Before launch**, one of the two | Free |
| 6 | Publish the Google sign-in app: Google Cloud, Audience, **Publish app**. Add the production address there too | **Before launch** | Free |
| 7 | Your own web address, and add it in Brevo so that codes do not land in spam | Better before launch | Yearly |
| 8 | Check what the law asks of electricians, and who checks their papers | Before you accept electrical jobs | - |
| 9 | Google Play account and 12 testers for 14 days (B11). Until then people download the app from the website | After launch is fine | One-time |
| 10 | Alerts on a locked phone: the app is ready, your free keys are missing (B4). Until then alerts show inside the app | After launch is fine | Free |
| 11 | Try the app on your own phone and a cheap one: [PHONE-TEST](PHONE-TEST.md), 15 minutes (B7) | Better before launch | - |
| 12 | Invites and points: approve the cost, then switch them on in Staff, Invites. With the start values one person can earn at most 23 free days a month, by bringing 10 people who each finish a job | When you like. They are off | Free days instead of plan money |

## 3. Known risks

- **Someone used the GitHub account twice, on 26 and 27 December 2026.** The code is clean and the secrets of the test site are new. The way in is not known, so it could happen again. Production must start with its own secrets.
- **300 emails a day** on the free plan. That is about 150 to 250 people signing in. Half of it is kept for sign-in codes. Google sign-in does not use it.
- **The test site sleeps** after 15 quiet minutes, and the first visitor waits up to a minute. Paid hosting ends that.
- **Never tried on a real iPhone.** It opens on a simulator only.
- **The Kinyarwanda was written with care but not by a native speaker.** A wrong word in a safety text could hurt someone.
- **Prices are not suggested** until enough jobs are finished. The first clients have to name one themselves.
- **An empty marketplace.** Find 20 to 30 checked workers in two or three neighbourhoods before you invite clients.
- **One person runs it.** Decide who answers a report about safety when you are asleep.

## The day of the launch

1. Everything marked **before launch** is done.
2. Start the production release in GitHub and approve it ([RUNBOOK](RUNBOOK.md#release-to-production)).
3. Sign in with the owner's address. That gives it the super admin role.
4. Post one job and answer it with a second phone. If payments are on, buy one weekly plan yourself.
5. Look at the System page after one hour, and at the end of the day.
