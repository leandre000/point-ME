# Product blueprint

What PointMe is, who it serves and how it works

## The product in one paragraph

PointMe helps people in Kigali find a skilled worker nearby. You describe the problem in your own words. Workers close to you answer with a price and an arrival time. You choose one, chat, get the work done and pay them directly. The worker keeps everything.

**Tagline:** Find a good worker near you.

![Welcome, home, offers and chat screens](images/screens-client.png)

## Why it needs to exist

| For someone who needs help | For someone who has a skill |
|---|---|
| Finding a plumber means calling friends and hoping | Work comes from word of mouth, so quiet weeks earn nothing |
| The price is unclear until the person is standing in the kitchen | Middlemen take a share of the job |
| There is no way to know who is coming into the home | Good work leaves no record that helps win the next job |

These are the starting beliefs. Thirty household and thirty worker interviews in January will confirm or change them.

## Who it is for

| Person | Situation | What they need from us |
|---|---|---|
| Renter in Kimironko, 28 | Works full time, tap leaks at 7 in the morning | An answer before leaving for work |
| Homeowner in Kibagabaga, 45 | Has a small repair every month | The same trusted person again |
| Plumber in Remera, 31 | Skilled, few regular clients, low-cost Android phone | Nearby jobs, and a name that grows |
| Cleaner in Kacyiru, 24 | Paid by the day, careful about safety | Known clients and a way to get help |
| Property manager, 38 | 40 apartments, constant small jobs | One place to post, track and rebook |

These are planning examples, not real customers.

## What makes it different

1. **Real offers, not a listing.** Several people answer with a price and a time. You compare them side by side.
2. **No commission.** Workers pay a small flat plan after two free jobs. There is no reason to hide work from us.
3. **Your door stays private.** Workers see an approximate area. Only the person you accept sees the exact place and your number.
4. **It speaks the way people do.** Write in Kinyarwanda, French or English. PointMe finds the trade and drafts the request.
5. **One neighbourhood at a time.** We open a sector only when enough workers there are ready.

## The main journey

1. The client writes what is wrong.
2. PointMe suggests the kind of work and the urgency. The client can change both, and writes a price.
3. Available workers in range with that skill get an alert.
4. Workers accept the price or send their own, with an arrival time.
5. The client accepts one. The exact place, phone number and chat open for those two people.
6. Both confirm the work is done. The client pays the worker directly.
7. Both can leave a review.

## Features

| Feature | What it does | Status in the starter code |
|---|---|---|
| Phone sign-in | Six-digit code, no password | Built and tested |
| Job drafting | Finds the trade and urgency from plain words | Built. The AI model is optional and off. |
| Nearby jobs and workers | Map and list inside the pilot area | Built |
| Offers | One live offer per worker per job. Workers cannot see rival prices. | Built and tested |
| Chat | Only between the two matched people | Built and tested |
| Completion and reviews | Both sides confirm, then review | Built and tested |
| Worker levels | New, Trusted, Pro and Master, earned by finished jobs and ratings | Built |
| Plans | Two free jobs, then RWF 1,000 a week or RWF 3,500 a month | Built. Live Mobile Money keys needed. |
| Safety | 112 button, reports, staff review, suspension | Built. Staff process still to be written up. |
| Get verified | A worker asks for a time and place, staff confirm, both are reminded | Built |
| Staff tools | ID checks, reports, basic numbers | Built |
| Data export and deletion | Inside the account | Built on mobile, planned for web |
| Swipe job feed for workers | One job per screen | Designed in the prototype, not built |
| Photos on jobs | Show the problem | Upload link ready, screens not built |
| Business accounts | Several jobs, saved workers, monthly record | Planned for year 2 |

## What we will not build yet

| Not now | Why | What would change our mind |
|---|---|---|
| Holding the client's money | May need a licence from the National Bank of Rwanda | Payment disputes above 3% of jobs |
| Calls inside the app | A normal phone call works | Number sharing causes harm |
| Automated ID checks | Meeting workers in person builds trust and costs little at this size | More than 100 new workers a week |
| Bookings weeks ahead | Speed is the promise | Over 20% of jobs are posted as flexible |
| A social feed | It does not help anyone fix a tap | Not planned |

## Worker levels

| Level | How to earn it |
|---|---|
| New | Joined |
| Trusted | ID checked, 3 finished jobs, rating of 4.0 |
| Pro | ID checked, 15 finished jobs, rating of 4.5 |
| Master | ID checked, 50 finished jobs, rating of 4.7 |

There are no daily streaks. A plumber should not lose standing for resting on Sunday.

## Screens

![Job drafting, price, worker profile and safety screens](images/screens-detail.png)

![Worker feed, offer, progress and rating screens](images/screens-worker.png)

The clickable prototype shows all 14 screens. It is the target design. The starter apps cover the same journey with simpler screens.

## How we make money

| Who | Pays | When |
|---|---|---|
| Client | Nothing | Always |
| Worker | RWF 1,000 for 7 days or RWF 3,500 for 30 days | After two finished jobs, to send new offers |
| Property manager | RWF 15,000 a month | From year 2 |

A plan never renews by itself. Paying early adds days. When a plan ends, current jobs can still be finished.

## How we know it works

| Measure | Pilot goal |
|---|---|
| Jobs that get an offer within 15 minutes | 70% |
| Accepted jobs that are completed | 85% |
| Clients who post again within 60 days | 20% |
| Workers who start paying after two free jobs | 25% |
| Plan price as a share of what a worker earns through PointMe | Under 10% |

> The number to watch first is the 15 minute offer. If people post and nobody answers, nothing else matters.

## Where it goes next

| Horizon | Direction |
|---|---|
| 2027 | One sector, then three. Business accounts tested. Photos and the swipe feed. |
| 2028 | All of Kigali. Repeat bookings. Trade training with partners. Voice requests in Kinyarwanda. |
| 2029 | A second city. Insurance for workers through a licensed partner, if workers ask for it. |
