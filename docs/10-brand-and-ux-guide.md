# Brand and UX guide

How PointMe looks, sounds and behaves

## The idea behind it

People who do skilled work in Kigali wear bright safety colours so that they are seen. PointMe borrows that: deep pine green for calm, hi-vis yellow-green for the one thing to press, and orange for what is urgent.

![Brand board with logo, colours, type and mascot](images/brand-board.png)

## Logo

The mark is a letter P that is also a map pin. The dot in the middle is you.

- Keep clear space around it equal to the dot's ring.
- Smallest size: 20 px on screen, 6 mm in print.
- Use pine on light backgrounds, hi-vis on pine, or one-colour black or white.
- Do not stretch, outline, tilt or place it on a busy photo.

## Colour

| Name | Code | Use | Contrast |
|---|---|---|---|
| Pine | #0B3B2E | Headers, dark buttons, selected items | 12.5 to 1 with white |
| Hi-vis | #D8F24A | The one main button on a screen | 12.8 to 1 with deep pine |
| Signal | #FF6A3D | Urgent labels and danger, with dark text | 5.7 to 1 with deep pine |
| Sky | #CFE8F5 | What PointMe understood or suggests | 6.9 to 1 with its text colour |
| Ink | #0E1B17 | Text | 17.7 to 1 on white |
| Slate | #52635C | Secondary text | 6.4 to 1 on white |
| Mist | #F2F6F4 | Page background | |

One hi-vis button per screen. Never put white text on hi-vis or signal.

## Type

**Bricolage Grotesque** for headlines, prices and names. **Figtree** for everything else. Both are open source. Body text is at least 16 px in the app. Office files use Calibri so that they open the same everywhere.

## Pim

Pim is a small pin in a hard hat. Pim appears when you wait, when you finish and when a list is empty. Pim never appears in safety, payment or error moments, and never makes anyone feel guilty.

## Your four references, turned into rules

| Reference | What we take | How it shows up |
|---|---|---|
| Duolingo's friendliness | Warmth and visible progress | Pim, worker levels, a clear finish |
| TikTok's energy | One thing at a time, thumb first | One job per screen in the worker feed |
| Apple's polish | Calm, spacing, small touches | One main action, soft press movement, no decoration without purpose |
| Futuristic AI | Help that is quiet and useful | Type a sentence, get a finished draft |

Three we added:

| Reference | What we take | How it shows up |
|---|---|---|
| inDrive | Both sides name a price | Offers and counter-offers |
| Airbnb | Trust before commitment | Profile, reviews and ID check beside each price |
| WhatsApp | Nothing to learn | Chat looks and works as expected |

We left out streaks, countdown pressure and endless scrolling. They hold attention, but they do not get a tap fixed.

## Rules for every screen

1. One question or decision at a time.
2. The price is always the largest thing after the title.
3. Say what happens next before asking for something.
4. Ask for location and alerts only when the reason is obvious.
5. Touch targets are at least 44 px, main buttons 52 px.
6. Colour never carries meaning alone. Add a word.
7. Works with large text and with animation turned off.

## States

| State | Show |
|---|---|
| Waiting | What is happening, and that it is safe to leave |
| Empty | What this place is for, and one action |
| Offline | What still works, and a way to retry |
| Error | What went wrong and what to do, in one sentence |
| Success | What changed |

## Voice

Plain, kind and short. Write the way a good neighbour talks.

| Instead of | Write |
|---|---|
| Request submitted successfully | Asking 4 people nearby |
| Insufficient subscription entitlement | Choose a plan to send more offers |
| An error has occurred | No connection. Check your internet and try again. |
| Service provider | Worker, or the person's name |

Write Kinyarwanda first with a native speaker, then English and French. The current translations are a first draft.

## Files

The brand folder holds the logo in SVG and PNG, the app icon, Pim in three moods and this board. Colours and sizes also live in the code: the brand colours in packages/shared/src/tokens.ts, and the colours of the screens, in three themes, in packages/shared/src/themes.ts. Change them there and in the website's globals.css.
