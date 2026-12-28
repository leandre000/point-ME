# Roadmap

What would make PointMe stronger, in the order I would do it. The first table is built. The rest are recommendations, not promises.

## Built in this round

| Feature | Why it matters |
|---|---|
| Save a worker and ask for them again | People go back to someone they trust. Without this they would swap phone numbers and leave the app. |
| Choose a day and time, up to 7 days ahead | Most work is not an emergency. |
| Price guide from finished jobs | Fair prices are the first question clients ask. It starts once a trade has 10 finished jobs in 180 days. Before that, no price is suggested. |
| Tell someone you trust | A stranger comes to your home. One tap sends a friend the name, the job and the time, never the address. |
| Labour and materials apart in every price | Fewer arguments about what was included. |
| Voice note instead of writing | Easier for people who prefer to speak Kinyarwanda. |
| Help, download and account deletion pages | Stores ask for them, and people look for them. |

## Next, before a public launch

| Idea | What it takes | Cost |
|---|---|---|
| Real email codes | Done, with Brevo | Free up to 300 a day |
| MTN MoMo for worker plans | Built and tested in MTN's sandbox. Real money needs a merchant account (B2) | MTN's fees |
| Push alerts while the app is closed | Built. Needs your free Expo and Firebase keys (B4) | Free |
| A Kinyarwanda speaker reads every text | A few evenings with `docs/kinyarwanda-review.csv` (B6) | Free or small |
| 20 checked workers in one neighbourhood first | Meeting them, checking IDs | Time |

The last one matters most. An app with nobody nearby loses people on the first try. Start with one area, such as Kimironko, and only then widen.

## After launch, to stand out

| Idea | Why | Size |
|---|---|---|
| Airtel Money beside MTN MoMo | Many workers use Airtel | Medium |
| Before and after photos on a worker's page, with the client's consent | Shows real work better than words | Medium |
| 7-day promise: the worker returns free if the same problem comes back | Answers the main fear about informal work. Needs clear rules first. | Medium, plus terms |
| Business accounts for landlords, hotels and offices | They have repairs every week | Large |
| Invite a friend, earn points for free plan days | Built, and off until you approve the cost (Staff, Invites) | Switch it on |
| WhatsApp alerts | Most people in Kigali read WhatsApp first. Meta charges for messages. | Medium |
| A worker's own calendar | Stops double bookings | Medium |

Left out on purpose: holding the client's money until the work is done. It would need a payment licence, and the SRS keeps PointMe out of the payment.

## Paid upgrades, when real people arrive

Check the current price on each site before you buy.

| Upgrade | When | What it changes |
|---|---|---|
| Render, always-on plan | Before the first real user. This one is worth it first: a person with a leaking pipe will not wait a minute, and a worker misses live alerts while the server sleeps. | No one-minute wait on the first request |
| Vercel plan that allows business use | Before you earn money | The free plan is for personal use |
| Neon paid plan | When data passes the free size, or for longer history | Restore to any moment in the last days |
| Own domain, such as pointme.rw | Before printing anything | Trust, and an email address on your own name |
| Google Play account | For the Play Store | One-time fee |
| Apple Developer account | For the App Store | Yearly fee |
| Neon Launch plan | When files pass 5 GB or the database passes 1 GB | Storage is paid by the GB, and the history for point-in-time restore gets longer |
| Sentry | At launch | Tells you about crashes. Has a free tier. |
