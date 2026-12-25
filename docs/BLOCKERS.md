# Blockers

Things only the owner can do. Each one has a working sandbox behind the same interface, so the product runs without it.

| # | Needs | What works meanwhile | Exact steps |
|---|---|---|---|
| B1 | SMS provider account (paid) | Listed test numbers sign in on the live site | 1. Create an Africa's Talking account and buy credit. 2. In Render, set `SMS_PROVIDER=africastalking`, `AT_USERNAME`, `AT_API_KEY`, and `AT_SENDER_ID` if you have one. 3. Sign in with your own number on MTN and Airtel. |
| B2 | MTN MoMo merchant account | Sandbox payment adapter, labelled on screen | 1. Register at momodeveloper.mtn.com, subscribe to Collections. 2. Set `PAYMENT_PROVIDER=momo` and the `MOMO_*` settings with `MOMO_TARGET_ENV=sandbox`. 3. Test, then ask MTN for live keys. |
| B3 | Cloudflare R2 bucket | Photos are kept in the database | 1. Create a bucket and an API token limited to it. 2. Set the `S3_*` settings in Render. |
| B4 | Expo account token and Firebase project for push alerts | Alerts are stored and shown inside the apps | 1. Run `npx eas-cli init` in `apps/mobile`. 2. Add `EXPO_TOKEN` to GitHub secrets. 3. Upload an FCM V1 key with `npx eas-cli credentials`. |
| B5 | Always-on hosting (paid) for NF-02 and NF-03 | Free Render service, which sleeps after 15 minutes | Move the Render service to Starter and Vercel to a plan that allows business use before real users. |
| B6 | Native Kinyarwanda speaker (FR-08) | Every string exists as a first draft | Review `packages/shared/src/i18n.ts`. |
| B7 | Two low-cost Android phones (NF-02) | See HANDOVER for what was run | Install the APK and time the first usable screen. |
| B8 | Data protection registration and lawyer review | Pages are marked as drafts | See your legal starter pack. |
| B9 | Error tracking account | Structured logs with request IDs | Create a free Sentry project, then ask for the SDK to be added. No error tracking code is included yet. |
| B10 | A private place for nightly backups (NF-04) | Backup and restore scripts, tested on every pull request. Neon keeps 6 hours of history. | 1. Create an R2 bucket for backups. 2. Add the secrets named in `.github/workflows/backup.yml`. 3. Set the GitHub variable `BACKUPS_ENABLED` to `true`. |
