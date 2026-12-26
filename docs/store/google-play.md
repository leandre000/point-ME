# Google Play listing

Prepared, not submitted. Check every line against the final app before you send it.

| Field | Text |
|---|---|
| App name | PointMe |
| Short description (80 max) | Find a skilled worker near you in Kigali and agree a price together. |
| Category | House and home |
| Contact email | iamshemaleandre@gmail.com |
| Privacy policy | https://pointme-web-pi.vercel.app/privacy (a draft until a lawyer reviews it) |
| Account deletion page | https://pointme-web-pi.vercel.app/delete-account |
| Package | `rw.pointme.app` |

## Full description

> PointMe helps you find someone nearby to fix, build, clean or carry.
>
> Say what is wrong in your own words. PointMe turns it into a job. Skilled people near you answer with their price and arrival time. You choose who comes.
>
> Your exact address and phone number stay hidden until you accept an offer. Then only that worker sees them.
>
> You pay the worker directly. PointMe takes no cut of the job.
>
> Works in Kinyarwanda, English and French. For now, PointMe covers Kigali only.

## Data safety answers

| Question | Answer |
|---|---|
| Data collected | Name, email, phone number if given, account number from Google if used, exact location, neighbourhood, languages spoken, photos (of the job, and a profile photo if added), voice notes, messages in the app, the kind of device that is signed in, people blocked |
| Shared with other companies | No |
| Used for ads or tracking | No |
| Encrypted in transit | Yes |
| Can people ask for deletion | Yes, in Account inside the app, and on the deletion page |

## Still needed

- A Google Play developer account, which costs a one-time fee.
- A release build signed through EAS: `npx eas-cli build --platform android --profile production`. The bundle from GitHub shows that it builds, but has a test key.
- A test number and code for the reviewer, under App content, App access.
- For a new personal account: a closed test with at least 12 people who stay in it for 14 days in a row, before you can ask for public release. Start this early.
- A 512 px icon (`apps/web/public/app/icon-512.png`) and a 1024 x 500 banner (`docs/store/play-banner.png`). Screenshots come with every Android run on GitHub, as `android-screens`.

The app targets Android 16 (API 36), which new apps must do since 31 August 2026. GitHub checks this on every build, and checks that the app does not ask for the camera, contacts, background location, or the microphone in the background. It asks for the microphone only when someone presses Record a voice note.
