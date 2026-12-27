# Blockers

Things only the owner can do. Each one has a working sandbox behind the same interface, so the product runs without it.

| # | Needs | What works meanwhile | Exact steps |
|---|---|---|---|
| B1 | SMS provider account (paid). Not needed now (D33) | People sign in by email or Google | Only if you want phone sign-in later: open an Africa's Talking live app for Rwanda, set `AT_USERNAME` and `AT_API_KEY` in Render, then `SMS_PROVIDER=africastalking`. The screens for it would have to be put back. |
| B2 | MTN MoMo merchant account | Sandbox payment adapter, labelled on screen | See [MTN MoMo, step by step](#mtn-momo-step-by-step) below. |
| B4 | Expo account token and Firebase project for push alerts | Alerts are stored and shown inside the apps | 1. Run `npx eas-cli init` in `apps/mobile`. 2. Add `EXPO_TOKEN` to GitHub secrets. 3. Upload an FCM V1 key with `npx eas-cli credentials`. |
| B5 | Always-on hosting (paid) for NF-02 and NF-03 | Free Render service, which sleeps after 15 minutes | Move the Render service to Starter and Vercel to a plan that allows business use before real users. |
| B6 | Native Kinyarwanda speaker (FR-08) | Every string exists as a first draft | See [Kinyarwanda, step by step](#kinyarwanda-step-by-step). |
| B7 | Two low-cost Android phones (NF-02) | See HANDOVER for what was run | Install the APK and time the first usable screen. |
| B8 | Data protection registration and lawyer review | Pages are marked as drafts | See your legal starter pack. |
| B15 | Find out how someone got into GitHub | The account is secured and the secrets were changed on 27 December 2026 | In the security log, look at 27 December, 02:28 UTC. It names the token or app. Remove it if it is still there. |
| B16 | Decide who checks an electrician's papers | Electrical jobs ask for a checked ID, not for a licence | Ask the regulator (RURA) what the law wants, then tell me the rule. |
| B11 | Google Play account (one-time fee) | The APK can be downloaded from the website | See [google-play.md](store/google-play.md). A new personal account needs 12 testers for 14 days first. |
| B12 | Apple Developer account (yearly fee) | iPhone users can add the website to their home screen | See [app-store.md](store/app-store.md). |
| B14 | Publish the Google sign-in app | Only the test users you listed can use Google. Email works for everyone | In Google Cloud: **Audience**, **Publish app**. For production, add its address under the client first. |

## Done already

Email codes, Google sign-in, photo storage and nightly backups work on the test site since 26 December 2026. Their steps stay below, because production needs its own.

## Change the secrets, step by step

Done on 27 December 2026, after someone twice used your GitHub access to run hidden code on the test server ([THREATS](THREATS.md)). Keep these steps for the next time.

First close the door. On GitHub, open **Settings** of your account:

1. **Password and authentication**: turn on two-factor authentication.
2. **Developer settings**, **Personal access tokens**: delete every token you do not know. **Applications**: remove what you do not use. **SSH and GPG keys**: delete unknown keys.
3. **Security log**: look at 26 December, 22:36 UTC, and 27 December, 02:28 UTC. It names the way in.
4. Check your other repositories for scrambled code in files named `init` or in `postcss.config.mjs`.

Then change these, one at a time. Never send a value in a chat. After each, the test site must still answer.

| Secret | Where to make a new one | Where it goes |
|---|---|---|
| Database password | Neon, `pointme-staging`, **Roles**, reset | Render `DATABASE_URL`, GitHub `BACKUP_DATABASE_URL` |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Neon, **Credentials**. Delete the old one | Render |
| `BREVO_API_KEY` | Brevo, **API keys**. Delete the old one | Render |
| `GOOGLE_CLIENT_SECRET` | Google Cloud, **Clients**, add a secret, then delete the old one | Render |
| `MOMO_` keys | Run `scripts/momo-sandbox.mjs` again | Render |
| `JWT_SECRET`, `OTP_PEPPER` | Any long random text, made by your password manager. Everybody signs in again | Render |
| `WEB_PROXY_SECRET` | The same | Render and Vercel, the same value |
| `SANDBOX_CODE` | Six new digits | Render, and GitHub `STAGING_SANDBOX_CODE` |

The backup keys and passphrase were only in GitHub. Change those too if step 3 shows that someone opened the settings.

## Kinyarwanda, step by step

No program replaces a person who grew up with the language. The sheet `docs/kinyarwanda-review.csv` holds every text of the website, the app, the emails and the help assistant.

1. Open the sheet in Excel or Google Sheets and share it with a fluent speaker. Two people are better than one.
2. They read "English" and "current Kinyarwanda". If a text is good, they leave it alone. If not, they write the better one under **correction** and `yego` under **approved**.
3. Words in curly brackets, such as `{name}`, must stay exactly as they are.
4. Save it as CSV, over the old file. Then run `node scripts/kinyarwanda.mjs import --dry` to see the changes, and the same without `--dry` to put them in.
5. Run `node scripts/kinyarwanda.mjs export`, then open a pull request.

Ask them about these first, because each is used in many places: `igiciro` for an offer, `guhagarika` for both cancelling a job and blocking a person, `mushakisha` for a browser, and `umwirondoro` for a profile.

## Email, step by step

1. Create a free account at https://www.brevo.com.
2. Add the address that codes come from as a sender, and confirm it with the code Brevo sends to it.
3. Open https://app.brevo.com/settings/keys/api, choose **Generate a new API key**, and copy it. It is shown once.
4. In Brevo, open your name, **Security**, then **Authorized IPs**. If unknown addresses are blocked, Brevo refuses our server even with the right key.
5. In Render, open `pointme-api-staging`, then **Environment**. Add `BREVO_API_KEY` with the key, and `EMAIL_FROM` as `PointMe <the address from step 2>`. Save and deploy. The API will not start if the key is there without `EMAIL_FROM`.
6. Sign in on the website with your own email address. Look in the spam folder too.

The free plan sends 300 emails a day. If you move to a bigger plan, set `EMAIL_DAILY_LIMIT` to its number.

Codes from your own domain reach the inbox more often than codes from a free address. Add the domain in Brevo once you own one.

## Google, step by step

1. Open https://console.cloud.google.com/auth/clients. If asked, create a project named `PointMe` and register the app: name `PointMe`, your support email, audience **External**.
2. Choose **Create client**, then **Web application**.
3. Under **Authorized redirect URIs**, add exactly `https://pointme-api-staging.onrender.com/v1/auth/google/callback`.
4. Create it. Copy the client ID and the client secret. The secret is shown only now.
5. In Render, add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` together, then save and deploy. A new redirect address can take from 5 minutes to a few hours to work.
6. Under **Audience**, choose **Publish app** before real users arrive.

The app asks only for the name and email address. Apple asks apps with Google sign-in to offer a private way in as well: see [app-store.md](store/app-store.md).

## Photo storage, step by step

The private bucket `pointme-files` exists in the Neon project `pointme-staging`. The address, region and name are already in Render. Two keys are missing, because a key must not pass through a chat.

1. Open https://console.neon.tech/app/projects/mute-moon-80768441, then **Settings**, then **Credentials**.
2. Choose **Create credential**. Name it `pointme-api`, tick **storage:read** and **storage:write**, nothing else.
3. In Render, open `pointme-api-staging`, then **Environment**. Add `S3_ACCESS_KEY_ID` with the value that starts with `nak_`, and `S3_SECRET_ACCESS_KEY` with the value that starts with `nsk_`. Save and deploy.
4. New files now go to the bucket. The server copies the old ones within minutes and compares each. The log shows `"step":"copies"`.
5. The database copies stay until you say they may go.

## Backups, step by step

The private bucket `pointme-backups` exists in its own Neon project, also named `pointme-backups`.

1. Open that project at https://console.neon.tech, then **Settings**, then **Credentials**. Create one named `nightly` with **storage:read** and **storage:write**.
2. Open the project `pointme-staging`, choose **Connect**, switch connection pooling off, and copy the connection string.
3. Invent a long passphrase and keep it in your password manager. Without it nobody can open a backup, you included.
4. On GitHub, open **Settings**, **Secrets and variables**, **Actions**, and add four secrets: `BACKUP_DATABASE_URL` (step 2), `BACKUP_PASSPHRASE` (step 3), `BACKUP_ACCESS_KEY_ID` and `BACKUP_SECRET_ACCESS_KEY` (step 1).
5. On the **Variables** tab, set `BACKUPS_ENABLED` to `true`.
6. Open **Actions**, **Nightly backup**, **Run workflow**. It must end with "Stored daily/…". It has then also restored that backup and compared it.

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
6. Sign in on the website as `worker@pointme.test`, open **Plan**, and pay. In the sandbox, MTN approves by itself: nothing appears on a phone. The end date of the plan should move. Paying early adds time, so an account that already has a plan says "active" before you pay.
7. To see a refused payment, sandbox numbers from 46733123450 upwards fail on purpose. Every other number succeeds.

If the API does not start, its log names the missing setting. To go back, set `PAYMENT_PROVIDER=mock`.

### Part 2. Live: real money

1. Ask MTN Rwanda for a MoMo business (merchant) account and access to the live Collections API. They will want your business papers. Ask them for the live address, the target environment name for Rwanda, and access to the Partner Portal. I could not confirm those values from public pages.
2. In the Partner Portal, create the live API user and API key. The script above works for the sandbox only.
3. Set `MOMO_BASE_URL`, `MOMO_SUBSCRIPTION_KEY`, `MOMO_API_USER`, `MOMO_API_KEY` and `MOMO_TARGET_ENV` in Render to the live values. The API asks for RWF as soon as the target is not `sandbox`.
4. Do all of this on the new production server, never on the test site. There, `APP_ENV` is `production` already. Set `NEXT_PUBLIC_LIVE=true` for its website, which removes the "Test site" bar. The API then refuses to start with any test setting, so email must be ready first.
5. Buy one weekly plan yourself with your own phone. Check that the money arrives in the merchant account and the plan becomes active.
