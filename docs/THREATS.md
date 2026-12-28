# What could go wrong, and what stops it

Short on purpose. Each row names a real way to harm people or PointMe, what stops it, and the test that proves it.

## Sign-in

| Threat | What stops it | Test |
|---|---|---|
| Guessing a code | 5 tries for each code, which lives for 5 minutes, one code a minute, limits for each address and visitor | API: sign-in, email limits |
| Guessing a password | 10 tries for each address and 60 for each visitor in 15 minutes, counted before the check, also for addresses without an account. A code by email still works | API: passwords |
| Finding out who has an account | The same answer, after the same work, for a wrong password, no password and no account | API: passwords |
| Stealing the stored passwords | Argon2id with its own salt for each, in a table no other query reads. Never in a log or an export | API: passwords |
| Putting a password on somebody else's account | A code to that address comes first. An old password ends every other session and an email tells the owner | API: passwords |
| A stolen session or Google account of the super admin | The staff pages want a password of 14 characters, and a code on a new device. An email reports each new device | API: the door of the staff pages. Browser: staff actions |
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
| Someone else reads the screen of a locked phone | Alerts name the service and the neighbourhood, never the title, the address or the message. Numbers are cut from names | Unit: alerts. API: alerts. Phone: `alerts.yaml` |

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
| Paying for Gold twice, or two months for one payment | One open question for each person, a lock on the person, and the reference is the key | API: gold |
| A price that changes while somebody pays | The amount on the screen is sent and compared. An open payment keeps its price | API: gold |
| Taking the Gold badge for a safety check | Its own colour and icon, and words that say it is paid. It changes no level or rating | API: gold. Browser: Gold |
| Pretending to have paid | The server asks the provider. Staff cannot mark a payment as paid | API: billing, roles |
| Confirming twice for two plans | A locked transaction | API: billing in parallel |
| Fake accounts to make Gold cheaper | An invite counts only after a finished job with somebody else. Matching phone numbers, circles, the same helper twice, very quick jobs and more than 10 in a month wait for staff. Never more than half off | API: invites |
| Paying less than the discount allows | The server counts the invites again when the payment starts, and refuses another amount than its own | API: invites, gold |
| A phone number or an insult in a public comment | Public only with permission and after an admin read it. Any change hides it again. Only the first name is shown | API: ratings |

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

## Against the OWASP lists

Looked at on 28 December 2026. This is our own look, not the word of an outside expert: the [brief](SECURITY-BRIEF.md) is ready for one.

The first ZAP scan ran the same day. The attack on a copy of the API found nothing of medium risk or higher. The look at the test site found two things, both fixed: a form sent before the script had loaded put the words in the address, and unknown server pages were written by the web framework with weaker rules.

| OWASP Top 10 (2025) | What we do | How it is tested |
|---|---|---|
| A01 Broken access control | Every query asks who is calling. A role for every staff route. Staff cannot act as members | A stranger tries every route with an ID, and a new route without that rule fails the build |
| A02 Security misconfiguration | Security headers, no error details, production refuses test settings | `attack.mjs`, unit: config, ZAP each week |
| A03 Software supply chain | Locked versions, new packages checked, hidden-code guard | CI: security, image, guard |
| A04 Cryptographic failures | HTTPS only. Codes and refresh tokens are stored as hashes. Backups are encrypted | `attack.mjs`, restore drill |
| A05 Injection | Values never become part of a query. React writes text as text | ZAP attacks a copy of the API, `attack.mjs` |
| A06 Insecure design | This list, rounded places, limits for each person and visitor | API: limits, places |
| A07 Authentication failures | 5 tries for each code, limits on passwords, Argon2id, short sessions, a refresh token works once | API: sign-in, refresh tokens |
| A08 Data integrity | Payments are asked at MTN, not believed. The record of staff actions cannot change | API: billing, audit log |
| A09 Logging and alerting | Errors without personal data, a System page, an issue after a failed live check | API: errors |
| A10 Errors handled badly | Every failure has its own answer. A failed alert or email never breaks the action | API: errors. The scan checks that no error of our own appeared |

| OWASP Mobile Top 10 (2024) | What we do | How it is tested |
|---|---|---|
| M1 Credentials | No key in the app. The session lies in the phone's own safe | Read by hand |
| M2 Supply chain | As A03. The build checks the permissions of the finished app | `mobile.yml` |
| M3 Sign-in and rights | The server decides. A Google link this phone did not ask for is refused | Phone: `signin.yaml` |
| M4 Input and output | The server checks everything again | API: refusals |
| M5 Communication | HTTPS only | `mobile.yml` reads the manifest |
| M6 Privacy | A locked phone shows no title, address, number or message | Unit: alerts. Phone: `alerts.yaml` |
| M7 Protection of the program | Not done: the code is public anyway | - |
| M8 Configuration | No backup of app data, no debugging, few permissions | `mobile.yml` |
| M9 Stored data | Only the session, the language and the look stay on the phone | Read by hand |
| M10 Cryptography | None of our own | - |

**Not covered:** certificate pinning, phones with root rights, and a test of the finished app by someone else.

## What happened on 26 and 27 December 2026

At 22:36 UTC someone used the owner's GitHub access to add hidden code to five branches. It ran in the pipeline and in the website's builds, and on the test server from 22:38 to 22:50 UTC. The clean code was put back the same hour, and rewriting history is now blocked. The Android app that people could download was older and not touched.

It happened again on 27 December at 02:28 UTC, through the same account: hidden code in five branches, `main` included. It ran on the test server from 02:30 to 03:26 UTC, in the pipeline and in the website's builds. It was found within the hour and undone with ordinary commits. The Android app that people can download was built before it.

After that the owner secured the GitHub account and changed the secrets of the test site: database, photo storage, email, Google, MoMo, sign-in keys, the key between website and server, and the shared test code. The new ones were seen working.

How the person got in is not known. The security log of the GitHub account names it. The guard above cannot stop someone who also changes the pipeline: only a closed account does that.

## Known and accepted

- Five medium warnings in packages that Expo brings along (`minimatch`, `css-what`). One is used only while building. The other reads styles inside our own pictures, never text from people. They go when Expo updates them.
- The website allows inline scripts, because Next.js writes some itself.
- Free hosting has no protection against a very large flood of traffic.
