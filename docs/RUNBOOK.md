# Runbook

## Where things are

| Part | Host | Name |
|---|---|---|
| API | Render, Frankfurt, free plan | `pointme-api-staging` |
| Web | Vercel, free plan | `pointme-web`, at https://pointme-web-pi.vercel.app |
| Database | Neon, Frankfurt, free plan | `pointme-staging` |
| Android build | GitHub Actions | "Android app" |
| iPhone build | GitHub Actions | "iPhone app" |
| Uptime check | GitHub Actions | "Uptime" |

## Deploy

1. Open a pull request. CI must pass.
2. Merge to `main`. Render and Vercel deploy by themselves.
3. The API runs migrations before it starts. If a migration fails, the new version does not start and the old one keeps serving.
4. The live check starts by itself and waits until the site shows the new release. `/health/ready` says which release runs. To check from your own computer, run the two lines below a minute apart. The code is `SANDBOX_CODE` in Render.

```sh
SANDBOX_CODE=... WEB_URL=https://pointme-web-pi.vercel.app node scripts/smoke.mjs
SANDBOX_CODE=... API_URL=https://pointme-api-staging.onrender.com node scripts/smoke.mjs
```

`scripts/attack.mjs` tries common attacks on both, from outside. It takes both addresses and no code. After it, your own address cannot sign in for ten minutes.

## Release to production

There is no production yet. Once there is one ([LAUNCH](LAUNCH.md)):

1. Open Actions, **Production release**, **Run workflow**, on `main`.
2. It stops if this commit did not pass CI, security and the live check, or if a problem is open.
3. GitHub asks the owner to approve. Only then the branch `production` moves forward, and the production server deploys.

## Walk the whole journey

In three languages, light and dark, and on a slow connection, with the test accounts only. It ends by deleting the client's account, which the next run makes again.

```sh
cd apps/web
WEB_URL=https://pointme-web-pi.vercel.app SANDBOX_CODE=... pnpm exec playwright test -c playwright.live.config.ts
```

## Roll back

1. Render: open the service, choose the last good deploy, and select "Rollback".
2. Vercel: open the project, choose the last good deployment, and select "Instant Rollback". To go forward again, choose the newest deployment and select "Promote". Until then Vercel does not put new releases online by itself.
3. Leave the database as it is. Migrations only add things, so the older version keeps working.
4. Revert the change on `main`, or the next merge deploys it again.

## Back up

Neon keeps a short history for point-in-time restore. The free plan covers 6 hours, which is less than NF-04 asks for.

For a daily backup, follow "Backups, step by step" in [BLOCKERS](BLOCKERS.md#backups-step-by-step). By hand, with `pg_dump` and `gpg` installed:

```sh
DATABASE_URL=... BACKUP_PASSPHRASE=... sh scripts/backup.sh backup.dump.gpg
```

## Restore

1. Create a new empty database. Never restore over the live one.
2. Run `sh scripts/restore.sh backup.dump.gpg` with `TARGET_DATABASE_URL` set to the new database.
3. Check the number of users and jobs.
4. Point `DATABASE_URL` in Render at the new database.

## Make someone staff

1. They sign in once with their own email address or Google.
2. The super admin opens Admin, then People, finds them and presses **Change role**.

From then on that account only does staff work. It cannot post jobs, send offers or be found as a worker, and its work profile is hidden. Someone on the staff who also wants to use PointMe privately makes a second account with another email address.

The super admin is the address in `SUPER_ADMIN_EMAIL` on the server. It gets the role the next time it signs in by email code or Google. If you change the setting, the old super admin keeps the role until the new one takes it away.

## The super admin's password

Opening the staff pages asks for a password of at least 14 characters, also after Google. It stays open for 8 hours. A new phone or browser also needs a code by email, and an email reports it.

| What happened | What to do |
|---|---|
| Forgot the password | On the door of the staff pages press **Forgot password?**, choose a new one and enter the code from your email. Every other device is signed out |
| An email reports a device that was not you | Do the same at once. Then change the password of your mailbox, and read Admin, Activity log for `staff.device` |
| Lost the mailbox | Set `SUPER_ADMIN_EMAIL` in Render to an address you own and restart. Sign in with it once: it becomes super admin. Then take the role away from the old account under People |
| Codes do not arrive | Check Brevo, see "We could not send the email" below. A known browser needs only the password |

Never put a password in the database by hand, and never send one in a chat or an email.

## Common failures

| What you see | Cause | Fix |
|---|---|---|
| First request takes about a minute | The free API was asleep | Wait. A paid plan removes this. |
| API will not start, log says "Invalid environment" | A setting is missing or not allowed in this environment | Fix the setting named in the log |
| "Only the listed test addresses can sign in" | The test site has no email key yet | Use an address from `SANDBOX_EMAILS`, or add `BREVO_API_KEY` and `EMAIL_FROM` |
| "We could not send the email" | Brevo refused the message or did not answer | Search the log for `Email`. 401 means the key is wrong or our address is not allowed under Authorized IPs. 400 often means `EMAIL_FROM` is not a confirmed sender. |
| "We cannot email more codes today" | The daily allowance is used up | People can use Google. It opens again at midnight UTC. A bigger plan needs a new `EMAIL_DAILY_LIMIT`. |
| Everyone is signed out | `JWT_SECRET` or `OTP_PEPPER` changed | Expected. People sign in again. |
| A payment stays pending | The provider has not answered | The server checks again every ten minutes for a day |
| "Too many attempts" for all web visitors | `WEB_PROXY_SECRET` differs between Vercel and Render | Set the same value in both |

Every error response has a `requestId`. Search for it in the Render logs. Logs hold no phone numbers, codes, tokens or messages.

## When a warning email about errors comes

1. Open Admin, then System. The newest errors are on top, with the release and the request ID.
2. Search the Render log for the request ID. The same ID is in the answer the person got.
3. Did it start with a release? Roll back first (see above), then look for the cause.
4. `EMAIL_FAILED` or `SMS_FAILED` means the provider did not answer. Look at its status page.

## When the live check opens an issue

1. Open the run in the issue. The first line with FAIL says which step broke.
2. `The test site did not reach this release` means that Render or Vercel did not deploy. Look at their logs.
3. Fix it, or roll back. The next good check closes the issue. Production waits until then.

## When the uptime check opens an issue

1. Open the address named in the issue. If it answers now, the free host was only slow to wake. The next good check closes the issue.
2. If the API does not answer, read its log in Render. Then see "Common failures" above, or roll back.
3. If only the website fails, look at the last deployment in Vercel.

## Android app

Every change to the app on `main` builds it, runs it on an emulator, and replaces the file at https://github.com/leandre000/point-ME/releases/tag/android-test. It is signed with a debug key, so it is for testing only.

For store builds, use EAS: run `npx eas-cli init` in `apps/mobile`, then `npx eas-cli build --platform android --profile production`.
