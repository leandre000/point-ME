# Security brief for an outside expert

One page. PointMe has tested itself. That does not replace you: the people who wrote it also wrote the tests.

**What it is.** A marketplace in Kigali that connects people with workers nearby. People post a job, workers send offers, both chat, meet and review. Workers buy a plan by MTN Mobile Money. Clients pay workers directly, so PointMe holds no money of theirs.

**What would hurt most, in this order**

1. Learning where somebody lives, or their phone number, without being hired by them.
2. Reading another person's chat, photo, voice note or support request.
3. Getting a staff role, or acting as somebody else.
4. A paid plan without paying, or points used twice.
5. Taking the service down, or code in the pipeline that nobody reviewed. This happened on 26 and 27 December 2026 ([THREATS](THREATS.md)).

**Parts.** Website: Next.js on Vercel. It keeps the session in a cookie that scripts cannot read, and passes requests on. Server: NestJS on Render. Database: PostgreSQL on Neon. App: Expo, Android and iPhone. Files: a private bucket. Code: https://github.com/leandre000/point-ME, public.

**What we already do.** [THREATS](THREATS.md) lists each threat, what stops it and the test. Each route with an ID is tried by a stranger, and a new route without that test fails the build. `scripts/attack.mjs` runs after every merge. ZAP looks at the test site each week and attacks a throwaway copy of the server. CodeQL, a secret scan, a package check and a check for hidden code run on every change.

**What we would like you to try**

- Rounded places: can repeated questions from different points narrow down a home?
- Two people pressing at once: accepting, paying, spending points, gifts.
- The session between website and server, and the header that tells the server who the visitor is.
- Google sign-in, and joining two ways of signing in to one account.
- Links for endorsements and public profiles. Uploaded photos and sound.
- The app: what stays on a lost phone, and links that open the app.
- The pipeline: who can change what runs, and what the secrets in GitHub open.

**Rules.** Test site only: https://pointme-web-pi.vercel.app and https://pointme-api-staging.onrender.com. Use the test accounts, which the owner gives you. No floods, because the hosting is free and shared. No tricks on people. Do not test MTN, Google, Vercel, Render, Neon or Brevo themselves.

**What we need back.** For each finding: how bad, how to repeat it, what to change. Then a second look after the fix. A check of three to five days should be enough for this size.

**Contact.** See https://pointme-web-pi.vercel.app/security.
