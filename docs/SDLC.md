# How PointMe is built, tested and kept safe

The seven phases of the software life cycle, and where each one lives in this repository. Every row points at something that runs or can be read.

| Phase | What we do | Where |
|---|---|---|
| 1. Plan | Goals, users, risks, tasks and what only the owner can do | [Product blueprint](02-product-blueprint.md), [Roadmap](ROADMAP.md), [Tasks](TASKS.md), [Blockers](BLOCKERS.md) |
| 2. Requirements | Numbered requirements with priority and status | [SRS](06-software-requirements-specification.md), [Traceability](TRACEABILITY.md) |
| 3. Design | System, data and screens | [System design](07-system-design.md), [Architecture](ARCHITECTURE.md), [Brand guide](10-brand-and-ux-guide.md), [Screens](SCREENS.md), [Decisions](DECISIONS.md) |
| 4. Build | Small branches, one pull request each, strict TypeScript, one shared set of rules for API, web and mobile | `apps`, `packages/shared`, `AGENTS.md` |
| 5. Test | Unit, API on real PostgreSQL, browser with accessibility checks, speed, Android emulator, iPhone simulator, ten payment cases, load, restore, attacks on a copy, live check. By hand: a real phone | `.github/workflows`, `scripts/smoke.mjs`, [Threat list](THREATS.md), [Phone test](PHONE-TEST.md) |
| 6. Deploy | A merge to `main` deploys the API and the website. The live check then runs by itself. The app is offered only after the emulator test passes. Production has its own release, which needs the live check and a person's approval. | [Runbook](RUNBOOK.md) |
| 7. Maintain | Uptime check four times a day, error list and warning email, weekly security scan, weekly package updates, nightly encrypted backup that is restored the same night, rollback and restore steps | System page, `uptime.yml`, `security.yml`, `dependabot.yml`, [Runbook](RUNBOOK.md) |

## The pipeline

| When | What runs | Stops the change if |
|---|---|---|
| Every pull request, first | A search for hidden code, before anything is installed or run | A line hides text, or a script would run by itself |
| Every pull request | Lint, types, unit tests, API tests, builds | Anything fails |
| Every pull request | Browser journeys at phone and desktop width with axe (WCAG 2.2 AA) | A journey or an accessibility rule fails |
| Every pull request | Speed of four public pages on a slowed-down phone: main content, movement, answer to a tap, script size, Lighthouse score | A page passes a limit in `scripts/speed.mjs` |
| Every pull request | Every text in three languages | One is missing |
| Every pull request | Load check with 50 people, backup and restore drill | Too slow, or a row is missing |
| Every pull request | CodeQL, secret scan of the whole history, new package review | A hole or a secret is found |
| Every pull request | Server image build and Trivy scan | A serious hole with a known fix is found |
| Changes to the security settings, and every week | ZAP looks at the test site and attacks a copy | It finds a hole of medium risk or higher that is not on our list |
| Changes to the app | Android build, permission and target check, two people on an emulator with alerts, the full journey on an iPhone simulator | Any step fails |
| Merge to `main` | API and website deploy, Play Store bundle, test app published | The new API version does not start: the old one keeps serving |
| After that, by itself | Live check: the core flow on the API and through the website, once the test site runs the new release | It opens a GitHub issue, and production releases wait |
| By hand | Production release (`release.yml`), prepared but off | The commit did not pass everything, an issue is open, or nobody approved |
| Four times a day | Live site check | It opens a GitHub issue |
| Every week | Security scan and package updates, reviewed one at a time | - |
| When GitHub has no free Mac | The iPhone job is started again, up to four times. A job that ran and failed is never repeated. | - |

## Security at each step

| Step | Control |
|---|---|
| Code | One shared validation schema for every input. Address and phone number only for the two matched people, tested for refusal too. |
| Secrets | Only in host settings and GitHub secrets. The history is scanned on every pull request. |
| Packages | Locked versions, weekly updates, new packages reviewed |
| Image | Runs without root rights, scanned for known holes |
| Live | HTTPS only, strict browser rules, rate limits, session cookies that scripts cannot read, permanent staff log, error list with request IDs, no personal data in logs |
| Data | Exact places, photos and voice notes go after 90 days, messages after a year, accounts on request |
