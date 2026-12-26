# Blockers

Things only the owner can do. Each one has a working sandbox behind the same interface, so the product runs without it.

| # | Needs | What works meanwhile | Exact steps |
|---|---|---|---|
| B1 | SMS provider account (paid) | Listed test numbers sign in on the live site | See [SMS, step by step](#sms-step-by-step) below. |
| B2 | MTN MoMo merchant account | Sandbox payment adapter, labelled on screen | See [MTN MoMo, step by step](#mtn-momo-step-by-step) below. |
| B3 | Cloudflare R2 bucket | Photos are kept in the database | 1. Create a bucket and an API token limited to it. 2. Set the `S3_*` settings in Render. |
| B4 | Expo account token and Firebase project for push alerts | Alerts are stored and shown inside the apps | 1. Run `npx eas-cli init` in `apps/mobile`. 2. Add `EXPO_TOKEN` to GitHub secrets. 3. Upload an FCM V1 key with `npx eas-cli credentials`. |
| B5 | Always-on hosting (paid) for NF-02 and NF-03 | Free Render service, which sleeps after 15 minutes | Move the Render service to Starter and Vercel to a plan that allows business use before real users. |
| B6 | Native Kinyarwanda speaker (FR-08) | Every string exists as a first draft | Review `packages/shared/src/i18n.ts`. |
| B7 | Two low-cost Android phones (NF-02) | See HANDOVER for what was run | Install the APK and time the first usable screen. |
| B8 | Data protection registration and lawyer review | Pages are marked as drafts | See your legal starter pack. |
| B9 | Error tracking account | Structured logs with request IDs | Create a free Sentry project, then ask for the SDK to be added. No error tracking code is included yet. |
| B10 | A private place for nightly backups (NF-04) | Backup and restore scripts, tested on every pull request. Neon keeps 6 hours of history. | 1. Create an R2 bucket for backups. 2. Add the secrets named in `.github/workflows/backup.yml`. 3. Set the GitHub variable `BACKUPS_ENABLED` to `true`. |
| B11 | Google Play account (one-time fee) | The APK can be downloaded from the website | See [google-play.md](store/google-play.md). A new personal account needs 12 testers for 14 days first. |
| B12 | Apple Developer account (yearly fee) | iPhone users can add the website to their home screen | See [app-store.md](store/app-store.md). |
| B13 | Email provider for sign-in codes | The email choice is hidden | See [Email, step by step](#email-step-by-step). |
| B14 | Google sign-in client | The Google button is hidden | See [Google, step by step](#google-step-by-step). |

## SMS, step by step

### Part 1. Real codes on the test site, only for your own numbers

1. Create an account at https://account.africastalking.com and a live app for Rwanda. Do not use the Sandbox app: it sends only to a simulator.
2. Ask for the Sender ID `PointMe` on MTN and Airtel. Approval can take weeks, so start early.
3. Buy a little credit. On 26 December 2026 one SMS cost RWF 12 on MTN and RWF 10 on Airtel. A code fits in one SMS.
4. In the app, open Settings, then API Key, and generate a key. It is shown once. Wait 5 minutes before you use it.
5. In Render, open `pointme-api-staging`, then **Environment**, and add these in one go. Then choose **Save and deploy**.

   | Key | Value |
   |---|---|
   | `AT_USERNAME` | The username of the live app, not your login name |
   | `AT_API_KEY` | The key from step 4 |
   | `SANDBOX_SMS_PHONES` | Your own numbers, separated by commas, such as `078…,073…` |
   | `AT_SENDER_ID` | `PointMe`, only after it is approved |

   Leave `SMS_PROVIDER`, `SANDBOX_PHONES` and `SANDBOX_CODE` as they are. The test numbers keep working, and nobody else can sign in or use your credit.
6. Sign in with your own number, once on MTN and once on Airtel.

### Part 2. Everyone

On the separate production API, set `SMS_PROVIDER=africastalking` and the `AT_` settings. Do not set the `SANDBOX_` settings there.

## Email, step by step

1. Create a free account at https://www.brevo.com.
2. Add the address that codes come from as a sender, and confirm it with the code Brevo sends to it.
3. Open https://app.brevo.com/settings/keys/api, choose **Generate a new API key**, and copy it. It is shown once.
4. In Brevo, open your name, **Security**, then **Authorized IPs**. If unknown addresses are blocked, Brevo refuses our server even with the right key.
5. In Render, open `pointme-api-staging`, then **Environment**. Add `BREVO_API_KEY` with the key, and `EMAIL_FROM` as `PointMe <the address from step 2>`. Save and deploy.

Codes from your own domain reach the inbox more often than codes from a free address. Add the domain in Brevo once you own one.

## Google, step by step

1. Open https://console.cloud.google.com/auth/clients. If asked, create a project named `PointMe` and register the app: name `PointMe`, your support email, audience **External**.
2. Choose **Create client**, then **Web application**.
3. Under **Authorized redirect URIs**, add exactly `https://pointme-api-staging.onrender.com/v1/auth/google/callback`.
4. Create it. Copy the client ID and the client secret. The secret is shown only now.
5. In Render, add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` together, then save and deploy. A new redirect address can take from 5 minutes to a few hours to work.
6. Under **Audience**, choose **Publish app** before real users arrive.

The app asks only for the name and email address. Apple asks apps with Google sign-in to offer a private way in as well: see [app-store.md](store/app-store.md).

## MTN MoMo, step by step

### Part 1. Sandbox: free, no real money

1. Open https://momodeveloper.mtn.com and choose **Sign up**. Open the link in the email within 24 hours, or you have to register again.
2. Sign in, open **Products**, choose **Collections**, and subscribe. Collections is the product that takes payments. You do not need Disbursements, because PointMe never pays anyone.
3. Open your profile. Under your subscriptions, show the **Primary key** of Collections and copy it.
4. On your computer, in the project folder, run these two lines in PowerShell. Node.js 22 must be installed.

   ```powershell
   $env:MOMO_SUBSCRIPTION_KEY = "paste the primary key here"
   ```

   ```powershell
   node scripts/momo-sandbox.mjs
   ```

   It creates the API user and API key, tries one test payment, and copies six settings to your clipboard. The keys are not shown on the screen.
5. Open https://dashboard.render.com, then `pointme-api-staging`, then **Environment**. Delete the old `PAYMENT_PROVIDER` row and choose **Save only**, because Render refuses a name that already exists. Then reload the page, open the arrow beside **Add variable**, choose **Import from .env**, paste, and choose **Save and deploy**.
6. Sign in on the website as 0780000003, open **Plan**, and pay. In the sandbox, MTN approves by itself: nothing appears on a phone. The end date of the plan should move. Paying early adds time, so an account that already has a plan says "active" before you pay.
7. To see a refused payment, sandbox numbers from 46733123450 upwards fail on purpose. Every other number succeeds.

If the API does not start, its log names the missing setting. To go back, set `PAYMENT_PROVIDER=mock`.

### Part 2. Live: real money

1. Ask MTN Rwanda for a MoMo business (merchant) account and access to the live Collections API. They will want your business papers. Ask them for the live address, the target environment name for Rwanda, and access to the Partner Portal. I could not confirm those values from public pages.
2. In the Partner Portal, create the live API user and API key. The script above works for the sandbox only.
3. Set `MOMO_BASE_URL`, `MOMO_SUBSCRIPTION_KEY`, `MOMO_API_USER`, `MOMO_API_KEY` and `MOMO_TARGET_ENV` in Render to the live values. The API asks for RWF as soon as the target is not `sandbox`.
4. Set `APP_ENV=production`. The API then refuses to start with any test setting, so real SMS (B1) must be ready first.
5. Buy one weekly plan yourself with your own phone. Check that the money arrives in the merchant account and the plan becomes active.
