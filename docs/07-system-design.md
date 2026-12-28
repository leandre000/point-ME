# System design

How the parts fit together and why

## The shape

One backend, one database, two clients. The API is a single deployable program divided into clear modules. A solo founder can run it, and any module can be split out later if one ever needs to grow alone.

![Architecture: mobile app and website connect to one API and PostgreSQL](images/architecture.png)

## Main choices

| Choice | Why | What we gave up |
|---|---|---|
| One repository | A change to a rule reaches backend, web and mobile in one pull request | Slightly longer installs |
| Shared rules package | The price limit, job states and validation exist once | A build step before the apps |
| PostgreSQL instead of Firestore | Matching needs row locks and transactions. Costs do not rise with every read. | Built-in offline sync |
| Phone codes and our own sessions | Phone is the identity people already have. One system serves web and mobile. | We must look after it ourselves |
| REST for writes, sockets for news | One place for permissions. A missed event only means a slower update. | A little extra traffic |
| Website as a gateway | Tokens stay in cookies that page scripts cannot read | One extra hop for web |
| OpenFreeMap | No key and no bill per map view | Less detail than Google in some streets. If the map does not load, the list is shown |

## How a job moves

![Job states from open to completed, cancelled, expired or disputed](images/states.png)

The allowed moves live in one shared function. The server checks it inside a locked transaction, so two people acting at the same second cannot create an impossible state.

## From request to match

![Sequence from describing a problem to both sides confirming](images/match.png)

## Paying for a plan

![Sequence for a Mobile Money plan payment](images/payment.png)

The payment reference is created before the request is sent. If the network drops, the same reference can be checked again and never charges twice. The plan is added inside a lock on the person, so two payments stack instead of overlapping.

## Data

![Entity diagram for users, jobs, offers, messages, payments and plans](images/erd.png)

Two more tables support the service: **otp_codes** for sign-in and **audit_logs** for staff actions.

## Finding who is near

Each search first narrows by a simple latitude and longitude box that uses an index, then measures exact distance. This runs on plain PostgreSQL. When one search has to scan more than about 50,000 rows, move to PostGIS, which Neon supports.

## Privacy by design

- Places are rounded to a grid of about 330 metres for anyone outside the match.
- Phone numbers appear only while a job is matched or under review.
- Workers see their own offer, never the others.
- The AI model receives only the job description, with phone numbers removed.

## Growing

| Stage | About | Change |
|---|---|---|
| Building | Under 50 testers | Free plans everywhere. The API sleeps when idle. |
| Pilot | Hundreds of users | Always-on API and a paid website plan |
| Kigali | Thousands | Two API instances. Add Redis so live messages and rate limits work across both. |
| More cities | Tens of thousands | PostGIS, a read copy of the database, a separate worker for alerts |

> One instance is a real limit today: live messages and rate limits are held in memory. Do not start a second instance before adding Redis.

## What happens when something breaks

| Failure | What users see | Recovery |
|---|---|---|
| API restarts | A short pause. Apps reconnect and reload. | Automatic |
| Database sleeps | The first request is slower | Automatic |
| Email provider down or allowance used up | New sign-ins by email fail, Google and active users are fine | Resend is tried first when both keys are set. Otherwise wait or change the key |
| MoMo down | Plans cannot be bought. Current jobs continue. | Payment is checked again later |
| Bad release | Errors after deploy | Roll back in Render or Vercel, see the handbook |
| Database lost | Service stops | Restore the last encrypted backup |

## AI, now and later

| Step | What | Rule |
|---|---|---|
| Now | Built-in word rules in three languages | Free, instant, no data leaves |
| Pilot | A model improves trade, title and urgency | Must be right on 90% of 100 real Kinyarwanda requests, or it stays off |
| Later | Voice to text for people who prefer to speak | The person confirms the text |
| Later | Price ranges from our own completed jobs | Shown only with at least 30 jobs for a trade and area |
| Later | Flags for risky messages | A person decides. Software never suspends anyone. |

AI never sets a price, chooses a worker or closes an account.
