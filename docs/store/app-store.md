# App Store listing

Prepared, not submitted. The iPhone app builds and opens on a simulator in GitHub Actions. It has not run on a real iPhone, because that needs a paid Apple account.

| Field | Text |
|---|---|
| Name | PointMe |
| Subtitle (30 max) | Find a good worker near you |
| Category | Lifestyle, then Utilities |
| Keywords (100 max) | plumber,electrician,cleaner,handyman,repair,Kigali,Rwanda,home,painter,carpenter |
| Support address | https://pointme-web-pi.vercel.app/help |
| Privacy policy | https://pointme-web-pi.vercel.app/privacy |
| Bundle ID | `rw.pointme.app` |
| Age rating | Answer the form: people can send messages, photos and voice notes to each other |

Use the full description in [google-play.md](google-play.md). Leave out any sentence about plans or prices for workers.

## What Apple checks, and where we stand

| Rule | State |
|---|---|
| Built with Xcode 26 or later | Done in GitHub Actions |
| Delete the account inside the app | Done, in Account |
| Privacy manifest | Done in `app.json` |
| No link or button to buy a plan outside Apple's payment | Done (FR-46). The app opens only the plain privacy and terms pages. |
| Report and block, because people can message each other | People can block someone on their profile and report from the job, and staff can suspend. Only two matched people can chat, and it closes with the job. |
| Encryption question | Answered in `app.json`: only standard HTTPS |

App privacy answers: name, email, phone number if given, precise location, photos, voice notes (audio data), signed-in devices and other user content. All are linked to the person, used only to run the app, and never used for tracking. The app asks for the microphone only when someone presses Record a voice note.

Sign-in: the app offers Google. Guideline 4.8 then asks for another way in that collects only a name and email address, lets people keep the address private, and does no advertising tracking. Email codes may not be enough, because the address is not hidden. Add Sign in with Apple before submitting. It needs the paid account (B12).

## Steps

1. Join the Apple Developer Program at https://developer.apple.com/programs/ (paid each year).
2. In `apps/mobile`, run `npx eas-cli init`, then `npx eas-cli build --platform ios --profile production`. EAS signs in to Apple and makes the certificates.
3. Run `npx eas-cli submit --platform ios`. The app appears in TestFlight.
4. Test it on a real iPhone, take the screenshots, fill in the listing above.
5. Give the reviewer a test number and the sign-in code in the review notes. Say that PointMe serves Kigali only.
