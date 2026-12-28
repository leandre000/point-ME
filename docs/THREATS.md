# What could go wrong, and what stops it

Short on purpose. Each row names a real way to harm people or PointMe, what stops it, and the test that proves it.

## Sign-in

| Threat | What stops it | Test |
|---|---|---|
| Guessing a code | 5 tries for each code, which lives for 5 minutes, one code a minute, limits for each address and visitor | API: sign-in, email limits |
| Using a stolen session for long | 15 minutes for each access token. A refresh token works once, and a second use ends the session everywhere | API: refresh tokens |
| Inventing or changing a token | Signed tokens, one allowed method | API: a token with a changed signature |
| The shared test code opening a real account | It works only for the listed test addresses. The server does not start if the super admin is one of them | API: sandbox. Unit: config |
| Someone types another person's email | An address counts only after a code or Google proves it | API: super role only once proven |

## Jobs, chat and files

| Threat | What stops it | Test |
|---|---|---|
| Changing an id to reach another person's job, chat, photo, payment or request | Every query asks who is calling | API: every route with an id refuses a stranger and changes nothing. A new route without a rule fails |
| Finding where someone lives | Strangers get a rounded place. Photos lose their GPS data. Exact places go after 90 days | API: place, photos |
| A file that is not what it says | Only JPEG, WAV and M4A, checked by content, with a size limit and a limit for each job | API: photos, voice. Unit: jpeg, voice |
| A script inside a message | React writes text as text, and the website allows scripts only from itself | Browser: security rules |

## The website and the API from outside

| Threat | What stops it | Test |
|---|---|---|
| A form on another website acts for a visitor | Cookies stay on this website, and the server refuses other origins | Browser: refusals. Live: `scripts/attack.mjs` |
| A made-up or unsigned token | Signatures are checked, and the role is read from the database | API: changed signature. Live: `scripts/attack.mjs` |
| A sign-in link that leads to another website | Only paths of this website are followed | Live: `scripts/attack.mjs` |
| Hidden files, database text or broken input | Nothing extra is served, and refusals say nothing from inside | Live: `scripts/attack.mjs` |

## Payments

| Threat | What stops it | Test |
|---|---|---|
| Pretending to have paid | The server asks the provider. Staff cannot mark a payment as paid | API: billing, roles |
| Confirming twice for two plans | A locked transaction | API: billing in parallel |
| Fake accounts to collect free days | An invite counts only after a finished job with somebody else. Matching phone numbers, circles, the same helper twice and very quick jobs wait for staff. At most 10 a month | API: invites |
| Using points twice from two phones | A lock on the person, and rows that can only be added, each with its own name | API: invites in parallel |

## Support and staff

| Threat | What stops it | Test |
|---|---|---|
| Filling the inbox or using up the emails | 5 requests a day for each address, 10 for each visitor. Support may use half of the emails | API: help requests |
| Personal data in an email or a log | Numbers, links and places are cut from emails. Logs hold the route, never the address, the body or a name | API: help requests, errors |
| Staff doing more than their role | A role for every staff route | API: a rule for every staff route |
| A forgotten open session of staff | Dangerous actions need a sign-in from the last 30 minutes, a reason and a second press | API and browser: staff |
| Nobody can say who did it | A record that the database itself refuses to change | API: audit log |

## Code and hosting

| Threat | What stops it | Test |
|---|---|---|
| Someone gets into the GitHub account and adds code | `main` needs green checks and cannot be rewritten. A check finds hidden code before anything of the project runs | `scripts/guard.test.mjs` |
| A package with a known hole | Locked versions, weekly updates, new packages checked, image scanned | CI: security, image |
| A bad release | The live check runs after every merge. Production needs it green, and a person's approval | `live.yml`, `release.yml` |
| Losing the database | An encrypted backup every night, restored the same night to prove it | `backup.yml`, `drill.yml` |

## What happened on 26 and 27 December 2026

At 22:36 UTC someone used the owner's GitHub access to add hidden code to five branches. It ran in the pipeline and in the website's builds, and on the test server from 22:38 to 22:50 UTC. The clean code was put back the same hour, and rewriting history is now blocked. The Android app that people could download was older and not touched.

It happened again on 27 December at 02:28 UTC, through the same account: hidden code in five branches, `main` included. It ran on the test server from 02:30 to 03:26 UTC, in the pipeline and in the website's builds. It was found within the hour and undone with ordinary commits. The Android app that people can download was built before it.

After that the owner secured the GitHub account and changed the secrets of the test site: database, photo storage, email, Google, MoMo, sign-in keys, the key between website and server, and the shared test code. The new ones were seen working.

How the person got in is not known. The security log of the GitHub account names it. The guard above cannot stop someone who also changes the pipeline: only a closed account does that.

## Known and accepted

- Five medium warnings in packages that Expo brings along (`minimatch`, `css-what`). One is used only while building. The other reads styles inside our own pictures, never text from people. They go when Expo updates them.
- The website allows inline scripts, because Next.js writes some itself.
- Free hosting has no protection against a very large flood of traffic.
