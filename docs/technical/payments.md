# Payments and the app stores

**Jobs.** Clients pay workers directly. PointMe never holds or moves that money.

**Plans.** Google Play requires its own billing when an app sells access to app features. Physical services are exempt. A worker plan is access to a feature, so version 1 sells plans on the website only. The mobile app shows plan status and does not sell, price or link to plans.

Before changing this, get a written answer from Google Play support, and check Apple's rules before the iPhone release.

**PointMe Gold.** The same rule: sold at `/gold` on the website, one month at a time. The app shows only the badge and the end date. A month of Gold is a row in `gold_months`. For a worker it also adds 30 days of plan behind the days already paid for. Every row of the table below was tested for Gold too, in `apps/api/test/gold.e2e-spec.ts`.

**How it works.** `POST /billing/checkout` creates a payment whose ID is also the MoMo reference. `POST /billing/payments/:id/confirm` asks MTN for the status and, inside a lock on the person, adds plan days once.

**When a person does not come back.** The server asks MTN about every open payment that is between one minute and one day old, each time its scheduled work runs. A plan that was approved while the app was closed starts by itself.

## What can go wrong, and what happens

Money is real only when MTN says `SUCCESSFUL`. Every row is a test in `apps/api/test/payments.e2e-spec.ts`, where a small server stands in for MTN and speaks as its Collections service does.

| Case | What MTN says | What happens |
|---|---|---|
| Approved | `SUCCESSFUL` | The plan starts |
| Refused, cancelled on the phone, or left until it ran out | `FAILED`, with a reason | No plan. Trying again makes a new payment |
| Slow answer | `PENDING` for a while | We wait. Asked four times at once, the plan still starts once |
| No answer after we asked | Nothing | The payment stays open, because the question may be on the phone |
| MTN is down before we asked | An error | "Mobile Money is not answering". Nothing stays open |
| Pressed twice | One request | One question on the phone and one plan |
| App closed halfway | `SUCCESSFUL` later | The scheduled check finds it |
| Paid early, or another plan | `SUCCESSFUL` | The new days go behind the old ones |
| Plan ended during a job | - | That job goes on to the end. Only new offers wait for a plan |
| A plan first, then Gold | `SUCCESSFUL` | Both run. The days of the plan wait until Gold ends, and the page shows the two dates before paying |
| Free days given in the past | - | They go behind a paid plan, and a payment goes behind them |

**Against MTN itself.** The whole path ran in MTN's sandbox: the live journey buys the weekly plan on the test site. The sandbox answers by phone number, so refusals need MTN's own test numbers. To see what each number answers today, run this with your key (nothing is stored, and no money moves):

```powershell
node scripts/momo-sandbox.mjs --cases
```

A real approval on a real phone was never tried. It needs MTN's answer (B2).

Google Play policy: https://support.google.com/googleplay/android-developer/answer/9858738
