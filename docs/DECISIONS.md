# Decisions

Choices made while building without the owner present. Newest last.

| # | Decision | Why |
|---|---|---|
| D1 | Built on the starter kit instead of starting again | It already matches the required stack and the SRS, and has real tests. The remote repository was empty, so there was no history to preserve. |
| D2 | Business, investor, financial, legal and marketing files are not in the repository | The repository is public. Those files stay in the owner's folder. |
| D3 | One `main` branch and one live environment | The handbook describes staging and production branches. The build brief says `main` is always deployable and asks for one free deployment. A production branch can be added later without code changes. |
| D4 | The live site runs as `APP_ENV=staging` | NF-07 says production must refuse test payment and test SMS settings, while the brief says payments stay in sandbox and no SMS account exists. So `APP_ENV=production` still refuses them, and `APP_ENV=staging` allows only clearly labelled sandbox adapters. |
| D5 | On staging, only the addresses in `SANDBOX_EMAILS` use the shared code kept in the host settings | They let the checks and the owner sign in as each role. The server never prints or returns a code. Changed on 26 December 2026 from phone numbers to addresses. |
| D6 | Photos and voice notes are kept in PostgreSQL until the bucket's keys exist | The storage class is chosen by settings, so the bucket takes over when its keys are set. See D35. |
| D7 | The Android APK is built on GitHub Actions | EAS needs an Expo login that is not on this machine. The same project still builds on EAS once `EXPO_TOKEN` is set. |
| D8 | The web address is `pointme-web-pi.vercel.app` | `pointme-web.vercel.app` already belongs to someone else. A custom domain costs money, so it is left to the owner. |
| D9 | Browser tests, the load check and the restore drill run on GitHub Actions | This computer has no Docker and an unstable connection. GitHub gives the same result every time. |
| D10 | Error tracking is not included | No free account is configured on this machine. Logs carry a request ID instead. See B9. |
| D11 | The mobile app has no payment screen or link | FR-46. Plans are sold on the web only. |
| D12 | The staff page is in English only | FR-08 covers the app that clients and workers use. |
| D13 | Limits per internet address are 600 requests a minute, 30 code requests and 60 code checks in ten minutes | Mobile networks put many phones behind one address, so tighter limits would lock out real people. Each phone number still gets one code a minute and five guesses for each code (FR-02, FR-03). |
| D14 | On Render, the visitor's address comes from Cloudflare's `cf-connecting-ip` | Measured on the live site: Render's own proxies made one visitor count as several, and would have made strangers share a limit. |
| D15 | The website leads with the mobile app, and still works fully in a browser | The owner asked for the site to show the app and its download first. The web app stays, because iPhone users have no other way in and plans are sold there (FR-46). |
| D16 | Icons are copied into one shared file | The owner asked for a mix of Phosphor and Hugeicons. Phosphor is used for actions and Hugeicons for trades, so each group looks the same everywhere. One file keeps both apps small. |
| D17 | The hero has no example card, and no page has invented numbers or reviews | The design advice the owner sent asks for this, and the brief forbids invented statistics. |
| D18 | A client can ask only for a worker they saved or worked with | Otherwise someone could send alerts to every worker one by one. Other workers do not learn who was asked. |
| D19 | The price guide uses finished jobs only after 10 in the same trade | With fewer, one odd price would mislead, and could reveal what one person paid. |
| D20 | The store profile in `eas.json` points at the test API | There is no production API yet. Change it when real SMS and payments are on. |
| D21 | The site check runs four times a day | The free hosts give limited hours each month. Checking every few minutes would use them up. |
| D22 | The test site sends real SMS only to numbers in `SANDBOX_SMS_PHONES` | The owner can try real codes without opening the site to everyone, spending credit on strangers, or losing the test numbers. |
| D23 | The price stays the whole amount, and materials are a part of it | Sorting offers, the price guide and older apps keep working. A worker who does not split the price changes nothing. |
| D24 | A voice note is heard by fewer people than the written words: workers while the job is open, then only the chosen one, then only the client | A voice identifies a person, and people say more than they write. Workers still need it to name a price. |
| D25 | Voice notes are not turned into text. A client who only speaks picks the kind of work | No free service writes Kinyarwanda speech well enough to trust with a price, and the recording would leave our servers. |
| D26 | The website sends sound as small WAV files, telephone quality | Browsers record in different formats and not every phone can play them. This one plays everywhere. A minute is at most 480 KB. |
| D27 | People sign in by phone, email or Google, and can have all three on one account | The SRS asks for the phone only. The owner asked for more ways on 26 December 2026. Someone who loses a phone can still get in. |
| D28 | Posting a job and offering skills need a phone number that the person types. It is not checked | Changed on 26 December 2026, because SMS is off (D33). The two matched people must be able to call each other. The number is kept in `contactPhone`, apart from the proven `phone`. It never signs anyone in and never counts as proof of who someone is. Only the matched person sees it, marked "not confirmed". What we lose: a number no longer keeps a suspended person out. So staff get an alert when a typed number also belongs to a suspended account, and they decide. |
| D29 | Accounts join only on proof. The email typed for receipts never signs anyone in | Otherwise someone could type another person's address and wait for them, or take over an account that never confirmed it. |
| D30 | Google's word about an address counts only for Gmail and Workspace addresses | Google runs only those mailboxes. For others it can be out of date, as Google's own guide says. |
| D31 | Google sign-in runs through the API and opens the normal browser, also from the app | One Google client and one secret serve the website, Android and iPhone. The app gets a one-time code that only it can use, never a Google token. |
| D32 | On the test site anyone can sign in by email or Google once they are switched on | No SMS credit can be spent any more. Strangers can reach the test workers only, and the banner says it is a test site. |
| D33 | Sign-in is by email code or Google only. `SMS_PROVIDER=off` | An email code costs nothing up to 300 a day, an SMS costs money each time. The Africa's Talking code stays behind the same class and can be switched on without new code. Replaces D22 for now. |
| D34 | Emails are counted: 8 codes a day for an address, 40 for a visitor, 300 in total. Staff are told at 80% | Without this, one person could use up the free allowance and lock everyone out. The visitor limit is wide because mobile networks put many people behind one address. Counts are keyed hashes and are deleted after two days. |
| D35 | Live files go to Neon Object Storage, in the project of the database. MinIO is for your own computer and the tests | Free up to 5 GB, no card, already in Frankfurt, and one supplier fewer than Cloudflare R2. MinIO is software somebody has to run and protect. The bucket is private: only the API reads it, after checking who asks. |
| D36 | A file is deleted through a list in the database, never directly | A file and its row cannot change together. The list is written in the same transaction as the row, and the server works through it until the bucket agreed. Neon stores lifecycle rules but does not run them, so our own 90-day clean-up does the work. |
| D37 | The server copies old files to the bucket by itself and keeps the database copy | Every copy is read back and compared. The database copies are removed only after the owner's approval, with `copy-files.js --drop`, which compares again. |
| D38 | Backups go to a bucket in a second Neon project, are restored every night and kept for 30 days | Losing or closing one project does not lose both. A backup nobody restored proves nothing. 30 days, because a person who deletes their account must not live on in backups. Photos and voice notes in the bucket are not in the backup: they live 90 days at most. |
