# Software requirements specification

Version 1.0. Structure follows ISO/IEC/IEEE 29148.

## 1. Introduction

### 1.1 Purpose

This document states what PointMe must do and how each requirement is checked. It is for the founder, developers, testers and partners.

### 1.2 Scope

PointMe is a marketplace for short jobs in Kigali. Version 1 covers sign-in, job posting, offers, matching, chat, completion, reviews, worker plans, safety reports and staff tools. It does not hold client money, make calls or schedule work weeks ahead.

### 1.3 Terms

| Term | Meaning |
|---|---|
| Client | A person who posts a job |
| Worker | A person with a worker profile who sends offers. One account can be both. |
| Offer | A worker's price and arrival time for one job |
| Match | The state after a client accepts one offer |
| Plan | Paid time during which a worker can send new offers |
| Pilot area | The part of Kigali where jobs can be posted |

### 1.4 Reading the tables

**Must** is needed for the pilot. **Should** is needed for public launch. Status is **Tested** (automated test exists), **Built** (code exists, checked by hand or type checks only) or **Planned**.

## 2. Overall description

### 2.1 Product view

Two clients, a mobile app and a website, use one backend and one database. See the system design document.

### 2.2 People and permissions

| Person | Can |
|---|---|
| Visitor | Read public pages, request a sign-in code |
| Client | Post, compare offers, accept, chat, confirm, review, report |
| Worker | All client actions, plus see nearby jobs, send offers and buy a plan |
| Staff | Confirm ID checks, resolve reports, suspend accounts, see totals |

### 2.3 Conditions

- Low-cost Android phones and unstable mobile data are the normal case.
- Many users will prefer Kinyarwanda.
- Personal data is covered by Rwanda's Law 058/2021.
- Only Rwandan mobile numbers can register.

### 2.4 Assumptions

Users have an email address or a Google account. MTN MoMo gives PointMe a merchant account. The National Cyber Security Authority authorises storage abroad, or the database moves to Rwanda.

## 3. Functional requirements

### 3.1 Accounts

| ID | Requirement | Priority | Status |
|---|---|---|---|
| FR-01 | A person signs in with a 6-digit code sent to their email address, or with Google. There is no other way in. | Must | Tested |
| FR-02 | A code expires after 5 minutes, works once, and locks after 5 wrong tries, including tries sent at the same moment | Must | Tested |
| FR-03 | A new code can be requested only once a minute for each address | Must | Tested |
| FR-04 | A session renews itself. Reusing an old renewal token signs out that whole session. | Must | Tested |
| FR-05 | A person sets a name before posting or offering | Must | Tested in the browser |
| FR-06 | A person can export their data | Must | Tested |
| FR-07 | A person can delete their account when no job is active. Name, phone, messages and places are removed. | Must | Tested |
| FR-08 | The app works in Kinyarwanda, English and French | Must | Tested. Kinyarwanda needs a native check (B6). |

### 3.2 Jobs

| ID | Requirement | Priority | Status |
|---|---|---|---|
| FR-10 | Plain words become a draft with trade, title, urgency and price guide | Must | Tested |
| FR-11 | The client can change every field of the draft | Must | Tested in the browser |
| FR-12 | Words such as smoke, sparks or gas show a safety warning first | Must | Tested |
| FR-13 | Jobs outside the pilot area are refused with a clear message | Must | Tested |
| FR-14 | A job expires after 2, 12 or 72 hours depending on urgency | Must | Tested |
| FR-15 | A client can have up to 5 open jobs | Should | Tested |
| FR-16 | Available workers in range with the right skill get an alert | Must | Tested in the app. Phone push needs an Expo account (B4). |
| FR-17 | Before a match, others see only an approximate place and no phone number | Must | Tested |
| FR-18 | A client can add photos | Should | Tested |

### 3.3 Offers and matching

| ID | Requirement | Priority | Status |
|---|---|---|---|
| FR-20 | A worker sends a price, arrival time and optional message. Sending again updates the offer. | Must | Tested |
| FR-21 | A worker sees only their own offer. The client sees all. | Must | Tested |
| FR-22 | A worker cannot offer on a trade that is not in their profile, or on their own job | Must | Tested |
| FR-23 | Plumbing, electrical and cleaning offers need a checked ID | Must | Tested |
| FR-24 | Only the client can accept, and two accepts at once produce one match | Must | Tested |
| FR-25 | A match reveals the exact place and both phone numbers to those two people only | Must | Tested |

### 3.4 Work, chat and reviews

| ID | Requirement | Priority | Status |
|---|---|---|---|
| FR-30 | Only the two matched people can read or send messages | Must | Tested |
| FR-31 | Messages arrive live and are also stored | Must | Tested |
| FR-32 | A job completes only when both sides confirm, and counts once | Must | Tested |
| FR-33 | Each side can review once, after completion | Must | Tested |
| FR-34 | Either side can cancel a matched job | Must | Tested |

### 3.5 Plans and payment

| ID | Requirement | Priority | Status |
|---|---|---|---|
| FR-40 | Two completed jobs as a worker are free. After that a plan is needed for new offers. | Must | Tested |
| FR-41 | A missing or expired plan never blocks an existing match | Must | Tested |
| FR-42 | Clients are never charged | Must | Tested |
| FR-43 | A plan starts only after the payment provider confirms | Must | Tested with a stand-in provider. MoMo code is written, not yet run against MTN. |
| FR-44 | Checking one payment many times adds time once | Must | Tested |
| FR-45 | Paying early adds to the remaining time | Must | Tested |
| FR-46 | The mobile app shows plan status without selling or linking to a plan | Must | Tested on an Android emulator |

### 3.6 Safety and staff

| ID | Requirement | Priority | Status |
|---|---|---|---|
| FR-50 | Either matched person can report a problem. The job becomes under review. | Must | Tested |
| FR-51 | The report screen shows the police number, 112, first | Must | Tested in the browser |
| FR-52 | Only staff can close a job under review | Must | Tested |
| FR-53 | Staff can suspend only a person named in the report. Suspension ends sessions at once. | Must | Tested |
| FR-54 | Staff confirm an ID check without storing the ID number | Must | Tested |
| FR-55 | Every staff action is written to a permanent record | Must | Tested |

### 3.7 Hire again and trust

| ID | Requirement | Priority | Status |
|---|---|---|---|
| FR-60 | A client can save a worker, see the list and remove them. Only the client sees it. | Should | Tested |
| FR-61 | A client can ask first for a worker they saved or worked with. That worker gets their own alert, even outside their usual area. Others can still answer and do not see who was asked. | Should | Tested |
| FR-62 | A client can choose a day and time from 1 hour to 7 days ahead. The job takes offers until then. | Should | Tested |
| FR-63 | The price guide shows the middle half of real prices once a trade has 10 finished jobs in 180 days, and says so | Should | Tested |
| FR-64 | A client can send someone the worker's name, the job, the area and the time. Never a phone number or exact place. | Should | Tested in the browser |
| FR-65 | Public pages explain how to install the app, get help and delete an account, in three languages | Must | Tested in the browser |
| FR-66 | A worker can say how much of the price is for materials. The client sees labour and materials apart, before and after accepting. Materials always cost less than the whole price. | Should | Tested |
| FR-67 | A client can record a voice note of up to a minute instead of writing, listen before sending and remove it. Workers can listen while the job is open, then only the chosen one until the job ends. | Should | Tested |
| FR-68 | The code email is in the person's language and has a plain text version | Must | Done, proven with a real email |
| FR-69 | A person can sign in with Google. The first time makes an account, later times open the same one. | Should | Tested up to Google's own page |
| FR-70 | A signed-in person can add or change an email address or add a Google account after proving it is theirs. One that belongs to another account is refused. | Should | Tested |
| FR-71 | Posting a job and offering skills need a phone number people can call. The person types it, nobody checks it, and it never signs anyone in. The matched person sees it marked "not confirmed". | Must | Tested |
| FR-72 | Staff are told when a typed number also belongs to a suspended account | Must | Tested |
| FR-73 | Codes by email are limited for each address, each visitor and the whole day. Staff are told before the day's allowance ends, and people are offered Google. | Must | Tested |
| FR-74 | Any everyday service can be found by name or everyday word in Kinyarwanda, English or French, or described as "Something else" | Must | Tested |
| FR-75 | A service can need nothing, a checked ID, or a checked ID and a licence staff have seen, before a worker can send an offer | Must | Tested |
| FR-76 | When nobody near offers a service, the app says so and can tell the person once when someone starts | Should | Tested |
| FR-77 | An older app version keeps working when a service is added | Must | Tested |
| FR-78 | The website finds a service from the first screen, and opens in the language of a shared link | Should | Tested |
| FR-79 | A person can show a photo, neighbourhood and languages. A worker can also show working hours, and finished jobs by kind of work | Should | Tested |
| FR-80 | A person can see where the account is signed in, and sign out one device or all others at once | Must | Tested |
| FR-81 | A person can block someone. Neither sees the other's new jobs, offers or requests. An agreed job goes on | Must | Tested |
| FR-82 | A person can choose which alerts reach the phone, except news about an agreed job | Should | Tested |
| FR-83 | Both people are reminded once before a booked job | Should | Tested |
| FR-84 | One screen says who sees what, and holds the data download and account deletion | Must | Tested |
| FR-85 | A person can ask a question and get an answer from the Help pages in three languages, or an honest "I am not sure" with a way to write to us. Danger shows 112 first | Should | Tested |
| FR-86 | The assistant never promises a price, shows personal details or changes an account or job | Must | Tested |
| FR-87 | The build stops when a text is missing in a language, and a fluent speaker can correct every Kinyarwanda text without touching code | Must | Tested |
| FR-88 | Anyone can write to support, signed in or not, and gets a request number and what happens next. 112 comes first | Must | Tested |
| FR-89 | A request is saved before any email. A failed email is tried again later, and support emails never use the half of the day's allowance kept for sign-in codes | Must | Tested |
| FR-90 | Support emails hold no phone number, code, link or exact place | Must | Tested |
| FR-91 | A signed-in person sees their own requests and our answers, never a private note or another person's request | Must | Tested |
| FR-92 | Staff can answer, note, assign and solve requests, and every change is in the permanent record | Must | Tested |
| FR-93 | Staff have a role: support, admin or super admin. Every staff route refuses every lower role | Must | Tested |
| FR-94 | The super admin is named by a server setting and gets the role only after proving the address. PointMe always keeps one | Must | Tested |
| FR-95 | Dangerous staff actions need a reason, a second press and a sign-in from the last 30 minutes | Must | Tested |
| FR-96 | Every staff change is in a record that nobody can change or delete | Must | Tested |
| FR-97 | Staff never see a private chat, an exact place or a code, and cannot mark a payment as paid | Must | Tested |
| FR-98 | Staff see recent errors of the server, website and app with their request ID, and the state of emails, files, backup and release | Must | Tested |
| FR-99 | The super admin gets an email when errors rise suddenly, at most once an hour | Must | Tested |
| FR-100 | The owner can make plans free for a time. Then every worker may send offers, and no payment is taken | Should | Tested, off |
| FR-101 | A person chooses White, Green or Dark after signing in. White is the start for everyone | Should | Tested |
| FR-102 | Opening an alert, in the list or from the phone, leads to what it is about and marks it as read. All can be marked as read at once | Must | Tested |
| FR-103 | After signing in, one button "Ask Pim" opens help from every screen. It is hidden in chats and forms, and never covers a button, the keyboard or the bottom bar | Should | Tested |
| FR-104 | Pim suggests three questions that fit the screen, and offers a person. The conversation goes to our team only when the person agrees | Should | Tested |
| FR-105 | A worker sees what clients paid for finished jobs in the last 7 days, 30 days or since the start, by day, with the list of jobs. It is never called a balance | Should | Tested |
| FR-106 | A worker sees their level, the next one, and a checklist whose open items lead to the next step. Before the first finished job there is one next step instead | Should | Tested |
| FR-107 | A worker sees why an ID check matters, which of their services need it, what to bring, where to go and their status, and asks for a time and place. Every notice about ID names the services and leads there | Must | Tested |
| FR-108 | Staff agree a time and place or cancel with a reason, both sides get one reminder, and only the super admin sets meeting places. No photo, copy or number of a document is ever stored | Must | Tested |
| FR-109 | A worker can add a text about the work, own skills, experience, training and languages. The profile shows them in one order on web and mobile, says what PointMe has not checked, and gives one next step to make it stronger | Must | Tested |
| FR-110 | A former boss or client can endorse a worker through a private link. It appears only when the worker agrees, cannot be edited, can be reported, and never changes the level, rating or order in search | Must | Tested |
| FR-111 | A worker can turn a public page on and off. It never shows a phone number, email or exact place, and closes at once | Must | Tested |
| FR-112 | Staff see reported endorsements and unseen certificates, and record a decision with a reason | Must | Tested |
| FR-113 | A person has an invite link and code. An invite counts after the invited person finishes a first job with somebody else. The page shows who joined, who finished, how many count and the next discount | Must | Tested |
| FR-114 | Invites that counted in the last 12 months lower the price of the next month of Gold: 5 invites 5%, 10 invites 10%, 25 invites 20%, 50 invites 30%, 100 invites 50%. Never more than half. Points, free days and invite badges are gone; old records stay | Must | Tested |
| FR-115 | Invites are off until the super admin turns them on. The super admin sets the steps, with a reason. Doubtful invites, and more than 10 in a month, wait for staff, who approve or refuse with a reason | Must | Tested |
| FR-116 | A worker narrows nearby jobs by service, distance and time, and keeps jobs for later | Should | Tested |
| FR-117 | One search finds services and workers in Kinyarwanda, English and French | Must | Tested |
| FR-118 | A client sees jobs in progress first and can post an earlier job again without typing it | Should | Tested |
| FR-119 | On a wide screen, my profile and shortcuts are on the left, and progress, verification and one tip on the right | Should | Tested |
| FR-120 | Nearby jobs and found workers can be seen as a list or on a map with service icons. Pins that cover each other are one pin with a number, and the chosen pin goes with its card | Should | Tested |
| FR-121 | The map has a full screen, "Search this area" and "Back to me", and never stops the page from scrolling | Should | Tested |
| FR-122 | A place is set by searching a neighbourhood, tapping, dragging the pin or using the phone's position, and is confirmed in words | Must | Tested |
| FR-123 | Directions open the person's own map app, or a web map when there is none | Should | Tested |
| FR-124 | When the map does not load, the list is shown and says so | Must | Tested |
| FR-125 | Staff go to their own dashboard after signing in. The server refuses staff accounts for posting, offers, search, earnings, levels, invites and work profiles | Must | Tested |
| FR-126 | "Today" shows what waits, with the waiting time of the oldest, then two weeks of new people, jobs posted, answered and finished, and services with no worker nearby | Must | Tested |
| FR-127 | Staff lists have search, a filter, an order and pages. The super admin can export people, jobs, payments and the record, with a reason | Should | Tested |
| FR-128 | Every staff action asks for a reason and is recorded | Must | Tested |
| FR-129 | In the app, staff have Today, Support, Reports and Account | Should | Tested |
| FR-130 | An alert on a locked phone never shows a title, an address, a phone number or the words of a message | Must | Tested |
| FR-131 | A tap on an alert opens the right page with the app open, behind, closed and on a locked phone | Must | Tested on an Android emulator with alerts the phone shows itself. The way through Firebase needs the owner (B4) |
| FR-132 | The app asks for permission only after posting a job, becoming a worker or pressing "Turn on alerts" | Must | Built. Seen in the code, needs a real phone (B4) |
| FR-133 | A public page and `/.well-known/security.txt` say how to report a security problem | Must | Tested |
| FR-134 | Every payment case (refused, cancelled, slow, silent, twice, app closed, early, plan ended, free days) ends in the right state, and a plan starts only when the provider says paid | Must | Tested against a stand-in for MTN. The approved case also in MTN's sandbox |
| FR-135 | A worker who lacks a needed check sees which one and where to go, before writing an offer | Must | Tested |
| FR-136 | What is typed in a form never goes into the web address | Must | Tested without scripts |
| FR-137 | A theme (White, Dark, Green) is chosen under Settings, Display, and changes the colours at once, without the server, in every open page | Must | Tested offline and on a slow line |
| FR-138 | Every page after signing in belongs to one marked tab, has a title and a way back, and signing out asks first | Must | Every page and link tested at five widths and with double text |
| FR-139 | A complaint to Pim gets a kind reply and three questions: which job, what happened, what would help. It goes to our team only when the person agrees, and gives a request number. Pim never promises money back or takes sides | Must | Tested |
| FR-140 | My requests shows number, topic, status, date and "New answer", never the messages. Each request has its own page by number, only for its owner. People search by number, filter, and cancel an open request after confirming. Staff see it as cancelled and cannot open it again | Must | Tested |
| FR-141 | People join with Google, or with email, a password and a code. They sign in with a password, Google or a code, choose a new password when they forget it, and add or change one in Settings. A changed password signs out other devices and sends an email. A super admin also gives a password of at least 14 characters to open the staff pages, and a code on a new device | Must | Tested |
| FR-142 | PointMe Gold is optional: RWF 10,000 for 30 days, one month at a time, paid with Mobile Money on the website only, never renewed by itself. It shows the exact result before paying and loses no paid day of a plan. A reminder comes 3 days before the end | Must | Tested |
| FR-143 | Gold gives a badge that says it is paid, quicker support after safety problems, and for workers a plan and job alerts 5 minutes earlier. Jobs for right now and safety jobs reach everyone at once. It never changes ratings, levels or the ID check | Must | Tested |
| FR-144 | The super admin sees members and income, sets the price for new payments and switches Gold on or off, with a reason that is recorded. Nobody can mark a payment as paid | Must | Tested |
| FR-145 | The website leads to the download page from Account. The app can be shared, shows its version, and says when a newer version can be downloaded | Should | Tested |
| FR-146 | A person can rate PointMe with 1 to 5 stars and a comment that may be empty, and can change it. PointMe asks only after a finished job, at most once in 60 days, never during a job, a payment or an open request. A low rating offers help from support | Should | Tested |
| FR-147 | Staff see the average, the months and the comments. A comment is public only when the person allows it and staff chose it. The public average is of everybody. Nothing is shown before there is a real comment | Must | Tested |

## 4. Quality requirements

| ID | Requirement | How it is checked | Status |
|---|---|---|---|
| NF-01 | 95% of requests finish in under 500 ms with 50 people active | Load check on staging | Met in a container of the same size: 13 ms. Not measured on Render. |
| NF-02 | The app opens to a usable screen within 3 seconds on a low-cost phone, once the server is awake | Timed on two phones | Not checked. Needs two phones (B7). |
| NF-03 | Service is available 99.5% of each month after launch | Uptime monitor | A check runs four times a day. Proving 99.5% needs paid hosting and a closer monitor (B5). |
| NF-04 | A lost database can be restored in 1 hour, losing at most 24 hours of data | Restore drill each quarter | Restore tested on every pull request. A copy every night, restored the same night. |
| NF-05 | Text contrast meets WCAG 2.2 AA, and touch targets are at least 44 px | Accessibility scan and review | Web scan passed. Mobile was reviewed by eye, not scanned. |
| NF-06 | No code, token, phone number or message body in production logs | Log review before launch | Checked on the live test API logs, 25 December 2026 |
| NF-07 | Production refuses to start with test payment settings, test accounts, or no way to email a code | Automated test | Tested |
| NF-08 | All traffic uses HTTPS | Host settings | Met: both hosts force HTTPS |
| NF-09 | Every change passes lint, types, tests and build before merging | CI | In use on every pull request |
| NF-10 | On a mid-range phone, a public page shows its main content within 2.5 s, moves by less than 0.1, answers a tap within 200 ms and scores 90 or more in Lighthouse | `scripts/speed.mjs` on every pull request | Met on the test machine. See HANDOVER for the numbers. |
| NF-11 | When the server is asleep, the person is told so within 5 seconds and keeps what they typed | Automated test | Tested on the website |
| NF-10 | A missed live event never leaves wrong information on screen | Events only trigger a reload | Built |

## 5. Outside connections

| Connection | Purpose | If it fails |
|---|---|---|
| Email provider | Sign-in codes | Clear message, try again. Existing sessions keep working. |
| MTN MoMo Collections | Plan payments | Payment stays pending and can be checked again |
| Expo push | Alerts | The app still updates when opened |
| Resend, then Brevo | Receipts | Payment is not affected |
| Neon Object Storage | Photos and voice notes | Jobs can be posted without photos |
| OpenFreeMap | Map tiles | Lists and forms still work |
| AI model | Better drafts | The built-in rules are used |

## 6. Data kept

| Data | Kept for | Reason |
|---|---|---|
| Phone and name | Until deletion | Account |
| Exact job place | 90 days after the job is posted, once it is closed, or until the client deletes the account | Service |
| Messages | 12 months, or until the account is deleted. Kept longer while a job is active or under review. | Safety review |
| Payments | As long as tax law requires | Accounting |
| Sign-in codes | 5 minutes, stored only as a hash | Security |

Both limits are applied by the housekeeping task (`apps/api/src/maintenance`) and tested.

## 7. Acceptance for the pilot

1. Every **Must** requirement is Tested, or Built and signed off by hand on two real phones.
2. One real payment, one real SMS on each network and one restore have worked.
3. A native speaker has approved the Kinyarwanda text.
4. The data protection application has been sent and the privacy notice reviewed by a lawyer.

## 8. Where the tests are

| Requirements | Test |
|---|---|
| FR-01 to FR-04 | apps/api/test, "auth" |
| FR-10, FR-12 | packages/shared, "drafting" |
| FR-13, FR-22, FR-23 | "enforces the pilot area, verified trades, skills and validation" |
| FR-17, FR-21, FR-25, FR-30 to FR-33 | "goes from post to review" |
| FR-24 | "lets exactly one of two simultaneous accepts win" |
| FR-32 | "counts a job once when both sides finish at the same moment" |
| FR-40 to FR-45 | "billing" |
| FR-50 to FR-53 | "turns a report into a dispute and lets only staff act on it" |
| FR-06, FR-07 | "exports and erases personal data" |
| NF-07 | apps/api/src/config.spec.ts |
