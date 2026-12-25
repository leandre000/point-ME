# PointMe prompt file

Prompts for building PointMe with an AI coding assistant. Open the assistant inside the `pointme` folder. It will read `AGENTS.md` for the project rules, so these prompts stay short.

**How to use them**

1. Use one prompt for each branch and pull request.
2. Ask for a plan first when a task touches sign-in, payment, personal data or the database.
3. Read the changes yourself. Run the checks. Never paste real keys, phone numbers or user data into a prompt.

## 0. Start of every session

```
Read AGENTS.md and docs/06-software-requirements-specification.md. Run pnpm install, pnpm test and pnpm typecheck, and tell me if anything fails. Then summarise in five lines what is built and what is not. Change nothing yet.
```

## 1. Any backlog task

```
Task: [paste the title and "done when" from docs/project/backlog.csv]

1. Find the requirement IDs this touches and the code that already does something similar.
2. Give me a short plan: files, database changes, risks, and what you will not do.
3. Wait for my yes.
4. Write a failing test for the main case and for the refusal, then the smallest change that passes.
5. Run pnpm lint, pnpm typecheck, pnpm test and pnpm test:e2e. Show me the real results.
6. Update the requirement status and docs. Draft the pull request text.
```

## 2. Match the prototype screens (PM-13)

```
Open "PointMe prototype.html" in docs/design. Rebuild the [welcome | offers | chat] screen in apps/mobile to match it.

Use tokens from packages/shared and the parts in src/components/ui.tsx. Keep every call to the API as it is. Handle loading, empty, offline and error states. Check at 360 px wide, with large text, and with animation reduced. One hi-vis button only. New text goes in packages/shared/src/i18n.ts in three languages.
```

## 3. Swipe job feed (PM-14)

```
Build the worker job feed as one job per screen, as in the prototype "Worker job feed" screen. Use a paging FlatList so it stays smooth on a cheap phone. Actions: accept the client's price, send another price, skip. Buttons must work without swiping. Skipped jobs stay hidden until the app restarts. Accepting sends an offer through the existing POST /jobs/:id/offers route. Do not add a new route.
```

## 4. Job photos (PM-15)

```
Add up to 3 photos to a job. POST /files/presign already returns an upload link.

Plan first. Cover: shrinking to under 500 KB and removing location data on the phone, storing keys in a new table through a migration, checking that each key belongs to the user, short-lived links for viewing, who may see photos before and after a match, and deleting them when the account is erased. Test that another user cannot attach or read someone else's photo.
```

## 5. MTN MoMo goes live (PM-21)

```
Prepare the MoMo integration in apps/api/src/integrations for the live service. Read MTN's current Collections documentation first and list every difference from our code.

Test with a fake HTTP server: approved, declined, timed out, provider down, and a late approval after the user closed the page. Add a job that checks payments left pending for more than 10 minutes. The provider's answer is the only proof of payment. Never log a phone number or key.
```

## 6. Delete old personal data (PM-24)

```
The requirements say exact job places are kept for 90 days and messages for 12 months. Write one script that removes them safely in small batches, can run twice without harm, skips jobs under review, and writes an audit row with counts only. Schedule it with GitHub Actions. Test the exact boundary days.
```

## 7. AI drafting trial (PM-39)

```
Create an evaluation for AiService.draft. Input: a CSV of real requests in Kinyarwanda, French and English with the correct trade and urgency. I will supply it with personal details removed.

Compare the built-in rules with the model. Report accuracy for each language, cost for 1,000 requests, slowest 5% response time, and every mistake that hid a safety warning. Turn the model on only if it is right on 90% of Kinyarwanda requests and misses no safety warning.
```

## 8. Second server (before growth)

```
We are about to run two API instances. List everything held in memory that would break. Then add Redis for Socket.IO and rate limits behind a setting, so one instance still works without it. Prove with a test that a message sent through one instance arrives at a user connected to the other.
```

## 9. Security review

```
Act as an application security reviewer. Read the code without changing it. Focus on: reading or changing another user's job, chat, payment or profile; code guessing; session theft; staff routes; location and phone leaks; and secrets in logs.

For each problem give the file and line, a concrete request that proves it, the harm, and the smallest fix. Say what you could not check. Do not report style issues.
```

## 10. Bug

```
Bug: [what happened]. Expected: [what should happen]. Request ID: [id]. Steps: [steps].

Reproduce it with a failing test before changing anything. Explain the cause in two sentences. Fix the cause, not the symptom. Look for the same mistake elsewhere.
```

## 11. Before a release

```
Compare main with production. List what changes for users, database changes, new settings, and risks. Confirm each migration still works with the version now running. Give me a 10-minute phone test for exactly what changed, and the steps to go back.
```

## Prompts for the other hats

**Product owner, every Monday**

```
Here are this week's numbers from the KPIs tab: [paste]. Compare them with the targets. Name the one constraint that limits us most, the evidence, and three small experiments ranked by effort. Say what the numbers cannot tell us. Do not invent figures.
```

**Researcher**

```
Here are notes from [number] interviews with names removed: [paste]. Group the problems by how often they came up. Quote short phrases exactly. List what contradicts our assumptions in the product blueprint. Separate what people did from what they said they would do.
```

**Marketer**

```
Write a WhatsApp post for the group [name] in [sector]. One useful tip about [problem], then one line about PointMe. Under 60 words. Plain and warm. No claims we cannot prove. Give an English version and a Kinyarwanda draft marked for review by a native speaker.
```

**Support**

```
A [client | worker] wrote: [message without names]. Draft a reply under 80 words: say what we understood, what happens next and when. If anyone may be in danger, begin with calling 112. Do not promise a refund, because PointMe does not hold job payments.
```

**Investor update**

```
Write a one-page monthly update from these facts: [cash, jobs, paying workers, problems, decision]. Begin with the most important change, good or bad. Compare with the plan. End with one specific request. Do not use words such as "exciting" or "revolutionary".
```
