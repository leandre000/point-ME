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
| D35 | Live files go to Neon Object Storage, in the project of the database. SeaweedFS is for your own computer and the tests | Free up to 5 GB, no card, already in Frankfurt, and one supplier fewer than Cloudflare R2. The brief named MinIO for local use, but its images were withdrawn from Docker Hub, so SeaweedFS (Apache 2.0) takes that place. Either one is software somebody has to run and protect. The bucket is private: only the API reads it, after checking who asks. |
| D36 | A file is deleted through a list in the database, never directly | A file and its row cannot change together. The list is written in the same transaction as the row, and the server works through it until the bucket agreed. Neon stores lifecycle rules but does not run them, so our own 90-day clean-up does the work. |
| D37 | The server copies old files to the bucket by itself and keeps the database copy | Every copy is read back and compared. The database copies are removed only after the owner's approval, with `copy-files.js --drop`, which compares again. |
| D38 | Backups go to a bucket in a second Neon project, are restored every night and kept for 30 days | Losing or closing one project does not lose both. A backup nobody restored proves nothing. 30 days, because a person who deletes their account must not live on in backups. Photos and voice notes in the bucket are not in the backup: they live 90 days at most. |
| D39 | Services are data in `packages/shared/src/catalog.ts`: 28 in ten groups, each with a check level (open, ID, licence) | Adding one is one id, one line and one icon. Electrical work needs a licence that staff have seen, because the wiring rules in Rwanda ask for one. Staff should confirm which licence counts. Childcare, medical care, passenger transport and security are left out until each is approved: the draft says so, and nothing is blocked by a word alone. |
| D40 | No starting price at all until 10 finished jobs | The old starting guides were our own guesses. An invented number on a price is worse than none. |
| D41 | Apps send the catalogue version they know (`x-pm-catalog`), and the server answers "Something else" for a newer service | App 1.1 and 1.2 stop on a service they have no icon for. Saving a profile from an older app keeps the services it cannot show. |
| D42 | "Tell me when someone joins" keeps the neighbourhood for 90 days, never the exact place, and alerts once | It answers an empty result honestly. It counts only workers who may already answer, so the alert is never empty. |
| D43 | The website leads with "Post a job". The app comes second. Replaces D15 | The owner asked for it. A visitor with a leaking pipe wants help now, not an install. Both stay one tap away. |
| D44 | `?lang=rw` opens a public page in that language and remembers it | One address for each page keeps links simple, and a shared link or a search result still opens in the right language. Share images are made from the site's own drawing, one for each language. |
| D45 | A worker's past work is the number of finished jobs by kind of work, with no photos | A photo of finished work is a photo of a client's home. We have no way yet to ask that client. The numbers come from real finished jobs, so nobody can invent them. |
| D46 | Blocking works in both directions, is not told to the other person, and never stops a job already agreed | Someone who is afraid needs quiet, not an argument. An agreed job has two people depending on it, and "Cancel job" and "Get help" are there for it. |
| D47 | Every request checks that its sign-in still exists | Signing out a lost phone must work at once, not after the 15 minutes its token lasts. It costs one small indexed read. |
| D48 | A person can silence new jobs, offers, messages and reminders on the phone, but not news about an agreed job | Someone who misses "you got the job" or "cancelled" leaves another person waiting. Silenced alerts still show in the app. |
| D49 | One question at the first start: "I need help" or "I want to work". A visitor who came to post a job is not asked | Three short steps at most: name, reason, and a phone number when it is first needed. |
| D50 | Both apps carry their own Kinyarwanda day and month names | Browsers and low-cost phones have none, and quietly show English. |
| D51 | The help assistant answers from 20 written answers, on the person's own device | It is free, works offline, and cannot invent a price or show someone's details. The Help page shows the same answers, so there is one place to correct. |
| D52 | AI may only pick one of those answers, never write one. It is off until the owner switches it on | A wrong promise costs trust. Before switching it on: the provider bills for each question (check its price page that day), the question leaves Rwanda without a name, number or email address, and its Kinyarwanda must be tried with a fluent speaker first. |
| D53 | Our own typed text files stay, instead of an i18n package | They already stop the build when a language is missing, add nothing to download, and work the same on the website, the phone and the server. Neon has no such package. |
| D54 | Corrections to Kinyarwanda come in through a reviewed sheet, and only approved lines are used | A reviewer needs no code. A line whose text changed since the sheet was made is refused, so an old sheet cannot undo newer work. |
| D55 | No speech recognition and no computer voice yet | The best open Kinyarwanda models get about one word in four wrong. See `technical/kinyarwanda-voice.md`. |
| D56 | One "waking up" note for every slow request, on the website and in the app | The free server sleeps after 15 minutes. The note says what is happening and that nothing typed is lost. Public pages never wait for the server, so they never show it. |
| D57 | The website runs in Cape Town (`cpt1`), not in the United States | Visitors from Kigali already enter Vercel there, so the page no longer crosses the Atlantic and back. It also costs nothing. Pages are made for each visitor, because of the three languages, so distance is felt on every page. |
| D58 | The "Test site" bar is part of the page from the start. A real site sets `NEXT_PUBLIC_LIVE=true` | Waiting for the server moved the whole page down after it had opened. Forgetting the setting shows the bar on a real site, which is the safer mistake. |
| D59 | TypeScript stays at version 6, and Node types follow the Node version we run | Version 7.1.2 was tried on 26 December 2026. The server's build tool (Nest CLI) refuses it. Newer Node types would allow code that Node 22 cannot run. |
| D60 | The landing page has one question, one pin, three steps and one closing section. The map with seven pins is gone | A new visitor should know in five seconds what PointMe does and how to start. Three sketches were compared at 360 and 1280 px: a pin beside the question, a centred white page, and a pin cut by the edge. The first was kept: the others lost the brand colour or put a shape behind words. Questions are on `/help`, the download on `/get`, prices on `/plan`. |
| D61 | The app picture on the landing page shows a job being described, not an offer | The offer picture showed test reviews. A visitor could take them for real ones. |
| D62 | Colours are named by their job (background, surface, text, main and so on) in `packages/shared/src/themes.ts`. Three themes, each in light and dark. Urgent and information colours are the same in every theme | A test measures every pair, so a new theme cannot be hard to read. Danger must not have to be learned again. |
| D63 | The look is kept on the phone or in the browser, not in the account. The website reads it from a cookie and sends the colours inside the page | Nothing has to run before the colours are right, so the wrong theme never flashes. The same person may want dark on the phone and light on a computer. |
| D64 | Replaced by D136 on 28 December 2026. The first screen of the website and its footer kept the pine colours in every theme | The owner asked for public pages that follow the choice, with White first |
| D65 | The app has a bottom bar with Home, Jobs, Alerts and Account. The map moved below the services on Home | One question comes first. The map is still there for people who want to look around. |
| D66 | A help request is saved first and emailed after. A failed email is tried again, later each time | A mail problem must never lose a request. |
| D67 | Support emails may use the first half of the day's email allowance. The other half stays free for sign-in codes | People must be able to sign in on a busy support day. |
| D68 | Phone numbers, codes, links and exact places are cut out of support emails. Staff read the full text on the staff page | Email is copied and kept in places we do not control. |
| D69 | A request from someone who is not signed in is never linked to the account with that address | The address was only typed, so anyone could have written it. |
| D70 | Solved requests are deleted after 180 days | Long enough for a follow-up, short enough to keep little. |
| D71 | Four roles: member, support, admin, super admin. Each may do everything the one before it may | One line of power is easy to check and hard to get wrong. |
| D72 | `isAdmin` stays and is written together with the role. It still counts as admin when the role says member | Going back one release must lock nobody out. |
| D73 | The super admin comes only from `SUPER_ADMIN_EMAIL`, at a sign-in that proves the address. The address may not be a test address | A shared test code or a typed address must never open the most powerful account. |
| D74 | Suspending, restoring, closing a report and changing a role need a sign-in from the last 30 minutes. Renewing a session does not count | A stolen or forgotten session can read, but cannot do harm. |
| D75 | Only the super admin can suspend other staff. The last super admin cannot be removed, suspended or deleted | Staff cannot lock each other or PointMe out. |
| D76 | Error reports stay in our own database: the source, the kind of error, the route and the request ID. No outside error service | Free, nothing personal leaves, and one less account to protect. It replaces B9. |
| D77 | Logs hold the route pattern, such as `/v1/jobs/:id`, never the address that was asked for. A database error keeps only its code | An address or an error message can hold what somebody typed. |
| D78 | The warning email starts at 5 server errors, or 25 reports from outside, in 15 minutes, when that is 3 times more than usual. At most one an hour | Anyone can invent reports from outside, so those weigh less. |
| D79 | The live check runs after each merge, once the test site shows that release or a newer one. A failure opens an issue, and production waits until it is closed | A green pipeline does not prove that the live site works. |
| D80 | The pipeline looks for hidden code before it installs or runs anything | It would have stopped the attack of 26 December 2026 (`THREATS.md`). |
| D81 | `PLANS_FREE` makes plans free for everyone and refuses every payment. It is off. Production may start without a payment provider only when it is on | We can open before MTN answers, and nobody pays for something that is free. |
| D82 | Production is a file, `render.production.yaml`, and an unused release workflow | Everything is ready to read and test, and nothing costs money before the owner says so. |
| D83 | Three themes: White, Green and Dark. White for everyone who has not chosen, also on a dark phone. This replaces the six looks of D62 | One simple choice. Lake and Clay become White. Someone who chose Pine keeps what they saw: its light side is Green, its dark side is Dark, and "follow my phone" becomes White. |
| D84 | One function, `alertPlace`, says where an alert leads. The website, the app and a tap on a locked phone all use it | Three lists would drift apart, and an alert that does nothing feels broken. A test fails when a new alert has no place. |
| D85 | Opening one alert also reads the others of the same kind about the same job, and reading a chat reads its alerts | Ten messages are one thing to open, not ten. |
| D86 | "Ask Pim" replaces the "?" button. It hides when a chat or form is open, and when it would lie on a button | One place for help on every screen, and nothing important is ever under it. |
| D87 | Pim has 25 written answers, forgives a small typing mistake, and answers a greeting. The word "AI" is not used while no AI model is on | People write quickly on a small keyboard. A name must be true. |
| D88 | A conversation is kept in memory only, for the person who had it. It joins a support request only when they tick the box, and only its newest 1,200 characters or less | Nobody sends more about themselves than they meant to. |
| D89 | Earnings count whole days in Kigali, today included. "All" counts everything and draws the last 12 months | The bars and the amount above them always agree. |
| D90 | "Earned" always says that clients paid directly, and is never called a balance | PointMe holds no money, so the word would be false. |
| D91 | New API tests go in their own files and share `apps/api/test/kit.ts` | Each file can run at the same time on its own database. |
| D92 | A pull request's app is tested on the emulator against its own server. What is published is tested against the test site | A new screen that needs a new server route could never pass before that route was live. |
| D93 | A worker has one open request for an ID check, and asking again changes it | Two requests would mean two meetings for one ID. |
| D94 | The alert about a booked ID check gives the time, not the place | An alert can be read on a locked phone. The place is on the page. |
| D95 | A meeting place is switched off, never deleted | Meetings that were agreed there keep their place. |
| D96 | Meetings are deleted 180 days after they end | We need to know that the ID was checked, not where we met. |
| D97 | An endorsement comes only by the worker's private link, from someone who signed in | A name stands behind the words, and strangers cannot fill a page with praise or insults. |
| D98 | "Hired on PointMe" is worked out from finished jobs each time it is shown, not stored | It can never say more than the jobs prove. |
| D99 | Phone numbers, email addresses and links are refused in profiles and endorsements | These texts are open to everyone. The contact number has its own field, for the matched person only. |
| D100 | The public page is not in search engines and is never cached | A copy would outlive the moment the worker turns it off. |
| D101 | The public page shows only the first name of an endorser, and no id of anyone | The endorser agreed to be on a profile, not on the open internet. |
| D102 | The same contact number on both accounts counts as endorsing yourself | It is the cheapest way to fake praise. |
| D103 | Invites are off until the super admin turns them on, and every change of the rules asks for a reason | Free days cost money. The owner decides when. |
| D104 | Points are rows that are only added. The database refuses to change or delete one, and each row names what it is for | Nothing counts twice, and a dispute can be looked up. |
| D105 | An invite waits for staff when phone numbers match, when the two people of the job belong to the same circle, when the same person helps twice, or when the job took under ten minutes | These are the cheap ways to cheat. A real friend loses only a little time. |
| D106 | The invite badge is on the invite page only, never on a profile | A popular person must not look like a skilled one. |
| D107 | Free days are added like a paid plan, behind the days that are left, with the points row as their source | One way to add days. The previous release understands it. |
| D108 | The app shows points and free days but not how to turn one into the other | The app never sells or links to a plan. |
| D109 | Points taken back can make a balance negative. Free days already used stay | Taking away a plan in the middle of work would hurt a client. |
| D110 | Three columns from 1280 px, only on pages for looking around. Forms, chats and single jobs keep one column | Side cards next to a form take attention away from it |
| D111 | The side columns are not built on small screens | A phone does not pay for requests it does not show |
| D112 | Search shows only people who may do that work today, the nearest first. A name search shows the same facts as the list of people nearby | A name that cannot come is a false promise. Nothing new becomes visible |
| D113 | "Post it again" sends only the job's number in the address. Words, place and price come from the server | Private words do not belong in an address |
| D114 | A saved job leaves the list by itself when it is taken or over | Nobody plans for work that is gone |
| D115 | Neighbourhood names are a list of 44 places inside PointMe, from OpenStreetMap | Free, works with a slow connection, and nobody's search for a place leaves PointMe. A name we do not know is set by tapping the map |
| D116 | The coloured style "liberty" by day, "fiord" for Dark | Clear roads and green areas by day. The words on "fiord" can be read, those on "dark" are too grey |
| D117 | The list is first and the map is a choice. After 12 seconds without a map, the list comes back | A list works on every phone and with a screen reader |
| D118 | In a page the map does not take one finger or the mouse wheel. On the full screen it does | People could not scroll past the map |
| D119 | Pins are grouped by our own small function, the same on the website and in the app | A pin library is large, and rounded places often lie on top of each other |
| D120 | A staff account cannot post, offer, search workers, earn, invite or be shown as a worker. Someone on the staff uses another account for private jobs | Staff see reports and people. The same person must not judge and take part |
| D121 | A job agreed before someone joined the staff can still be finished by them | Rule 1: nothing may break an agreed job |
| D122 | Every staff action asks for a reason, also "I saw the ID" and "Solved" | The record is only useful when it says why |
| D123 | An export has no phone number, no email and no exact place, at most 10,000 rows, and only the super admin can make one | A file leaves PointMe and cannot be called back |
| D124 | Staff lists have pages with a number. Search, order and filter happen on the server | A list of 50 newest people hid everyone else |
| D125 | The app gives staff four tabs: Today, Support, Reports, Account. The rest opens the website | Urgent things fit a phone. Tables do not |
| D126 | An alert on a locked phone says the service and the neighbourhood, not the title people typed. The app shows the title | People type addresses and phone numbers into titles |
| D127 | Ten messages in one chat are one line on the phone, and an alert is thrown away after a day | Less noise, and nothing old at night |
| D128 | The build of a pull request shows alerts by itself, so taps are tested without Firebase. What people download does not have this | The emulator cannot receive real alerts without the owner's keys |
| D129 | The iPhone test runs with its own server on the same Mac | The test site sleeps, and two tests shared the same accounts |
| D130 | ZAP only looks at the test site. It attacks a copy that is thrown away | An attack fills the test site with rubbish, and the hosting is shared |
| D131 | On real phones the lab only signs in and writes a draft. It does not press buttons by itself | A robot could write to support or delete the test account |
| D132 | The ten payment cases run against a stand-in for MTN on every pull request. MTN's sandbox is used for the live journey only | The sandbox cannot be told to be slow, silent or down, and it is not always up |
| D133 | A worker without the needed check sees "Get verified" where the offer form would be | The form was refused only after everything was typed |
| D134 | Every form says `method="post"` | A form sent before the script has loaded would put the words in the address. The ZAP scan found it on the contact page |
| D135 | `gradle/actions` stays at version 5 | Version 6 brings a part that is not open source, with terms the owner would accept by using it. Version 5 works |
| D136 | Every page follows the theme, the public ones too. White: white bars. Dark: dark bars and pages. Green: light pages with bars in the deep PointMe green. The browser holds all three and changes them itself; the cookie only tells the server for the next page | The old switch waited for the server, so nothing happened for seconds on a slow line, and it failed without a connection |
| D137 | One bar on every page, with Home, Jobs, Alerts and Account. On a phone the four are at the bottom. In the app the bar lies outside the screens, so it stays under a job or a setting; only the chat with Pim covers it | Pages without a marked tab left people unsure where they were, and the way home took several taps |
