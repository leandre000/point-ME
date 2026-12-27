# Engineering and operations handbook

GitHub, testing, releases, security, backups and maintenance

## Ownership

| | |
|---|---|
| Owner and developer | Izere Shema Leandre |
| GitHub | leandre000, repository leandre000/point-ME, public |
| Email | iamshemaleandre@gmail.com |

Turn on two-step sign-in for GitHub, Google, Vercel, Render, Neon, Cloudflare, Expo and MTN before anything else. Keep recovery codes offline. Give one trusted person sealed instructions in case you cannot work.

> **How it runs today.** There is one live environment, a test site that deploys from main. The staging and production split described here is the plan for launch. See D3 in [DECISIONS](DECISIONS.md) and the exact steps in the [RUNBOOK](RUNBOOK.md).

## Branches

![Flow from branch to pull request, staging and production](images/cicd.png)

- **main** is always ready to run and deploys to staging.
- **production** is what users have. It changes only through a pull request from main.
- Work happens on short branches named by type: feat/offer-timer, fix/otp-message, chore/upgrade-expo.
- A branch lives for less than three days. If it needs longer, split it.

## Commits and pull requests

Use Conventional Commits: **feat(api): expire old offers**. Types are feat, fix, docs, test, chore and refactor.

1. Open the pull request early and fill in the template.
2. Wait for both CI jobs to pass.
3. Read your own changes from top to bottom, the next morning when it is not urgent.
4. For sign-in, payment, privacy or database changes, ask another developer to read it.
5. Squash and merge. Delete the branch.

Pull requests from main to production use a merge commit, so both branches keep the same history.

> Branch protection may need a paid GitHub plan for private repositories. The setup script tries and tells you. Without it, follow these rules by hand.

## Tests

| Level | What it covers | Where |
|---|---|---|
| Rules | Prices, states, phone numbers, drafting, distance | packages/shared |
| Settings | Production refuses unsafe values | apps/api/src |
| Whole journeys | Real HTTP, real PostgreSQL, live messages, simultaneous actions | apps/api/test |
| Types and build | All apps, and an Android bundle | CI |
| By hand | Post to review on two phones over mobile data | Before each release |

Every bug gets a test that fails first. Every new rule tests the refusal as well as the success.

## Environments

| | Local | Staging | Production |
|---|---|---|---|
| Branch | Yours | main | production |
| Database | Docker | Neon project 1 | Neon project 2 |
| Payments | Stand-in | MTN sandbox | MTN live |
| Email codes | Printed in the log | Brevo, and test addresses | Brevo |
| Data | Invented | Invented | Real, never copied elsewhere |

## Setting up hosting for the first time

1. **GitHub.** The repository is https://github.com/leandre000/point-ME.
2. **Neon.** Create two projects in Frankfurt with PostgreSQL 17. Copy the direct connection strings.
3. **Render.** New Blueprint, choose the repository. Fill in the empty secrets. Remove the production service from the plan until you are ready to pay.
4. **Vercel.** Import the repository, set the root folder to apps/web, set the production branch to production. Add API_URL, NEXT_PUBLIC_SITE_URL and WEB_PROXY_SECRET.
5. **Buckets.** `pointme-files` in the main Neon project and `pointme-backups` in a second one. A separate key for each: see BLOCKERS.
6. **Expo.** Run eas init in apps/mobile. Add an EXPO_TOKEN secret in GitHub.
7. **Backups.** Add the secrets named in backup.yml and set the variable BACKUPS_ENABLED to true.
8. **First staff account.** Set `SUPER_ADMIN_EMAIL` on the server, then sign in with that address by email code or Google. That account can give the others their role under Staff.

The test site uses `APP_ENV=staging`, which allows a shared code for listed test addresses and stand-in payments. `APP_ENV=production` refuses both.

## Releasing

1. Staging has the change and the journey works on a real phone.
2. Open a pull request from main to production. List what changed for users.
3. Merge between 9:00 and 15:00, Monday to Thursday.
4. Watch errors and sign-ins for 30 minutes.
5. For mobile, run the Mobile build workflow, then roll out to 10%, 50% and 100% of users.

**Going back.** In Render or Vercel, redeploy the last good version. This works because database changes always support the previous version: add first, use next, remove one release later.

## Security

| Risk | What we do |
|---|---|
| Guessing a code | Five tries, five minutes, one a minute, limits for each visitor |
| Stolen session | Access lasts 15 minutes. Renewal tokens work once and are stored as hashes. |
| Token theft in the browser | Cookies that scripts cannot read, same-site checks |
| Token theft on a phone | Keychain or Android Keystore |
| Reading someone else's job | Checked on every route. Strangers get "not found". |
| Fake payment | Only the provider's answer counts |
| Bad input | Every field checked by shared rules. TypeORM sends values separately from SQL. |
| Known flaws in packages | Dependabot weekly and an audit in CI |
| Secrets in Git | Ignored files, plus a scan of the full history |
| Staff misuse | Every action recorded. Few staff accounts. |

Before public launch, pay an outside tester for a two-day review and fix everything serious.

**If a secret leaks:** replace it at the provider, update the host, redeploy, check the logs, and write down what happened. Changing JWT_SECRET ends access tokens. Changing OTP_PEPPER signs everyone out.

## Backups

- Every night at 01:23 UTC the database is exported, encrypted, stored in the backup bucket, downloaded again and restored into an empty database, which is then compared.
- The same run deletes copies older than 30 days.
- The passphrase is kept in a password manager and on paper. Without it the backups are useless.
- Once a quarter, restore into an empty database with scripts/restore.sh and count users and jobs. The script refuses a database that already has tables.

A nightly copy means up to 24 hours could be lost. Neon's own history can recover more recent moments, within the limits of the plan.

## When something goes wrong

| Level | Example | Answer within |
|---|---|---|
| 1 | Someone in danger, data exposed, nobody can sign in | 15 minutes while awake |
| 2 | Payments or chat failing | 2 hours |
| 3 | One screen broken | 2 days |

1. Protect people first: call, suspend or switch off.
2. Tell affected users what you know.
3. Fix or roll back.
4. Within two days write what happened, why, and one change that stops it.

If personal data is exposed, call your lawyer the same day. Law 058/2021 sets short deadlines for telling the authority.

## Watching the service

Open Admin, then System, for the newest errors, and search the Render logs for the request ID. Add an uptime monitor on /health. Alert on: errors above 1%, no sign-ins for two daytime hours, code requests above three times sign-ins, any service at 70% of its free limit.

> Uptime checks on a free Render service keep it awake and use its 750 hours. One service fits. Two do not.

## Regular work

| When | What |
|---|---|
| Daily during the pilot | Reports, failed payments, errors |
| Monday | Numbers, top three risks, dependency updates |
| Monthly | Costs against limits, staff accounts, slow queries |
| Quarterly | Restore drill, replace keys, Expo upgrade, delete unused code |
| Yearly | Outside security review, data protection registration, domain and store accounts |

## Adding something new later

Every outside service sits behind one class in apps/api/src/integrations. To add Airtel Money, another email provider or a new AI model:

1. Add its settings to config.ts and refuse to start without them.
2. Write the class with a time limit on every call.
3. Decide what users see when it fails.
4. Turn it on in staging, then production, with the old one ready.
