# Payments and the app stores

**Jobs.** Clients pay workers directly. PointMe never holds or moves that money.

**Plans.** Google Play requires its own billing when an app sells access to app features. Physical services are exempt. A worker plan is access to a feature, so version 1 sells plans on the website only. The mobile app shows plan status and does not sell, price or link to plans.

Before changing this, get a written answer from Google Play support, and check Apple's rules before the iPhone release.

**How it works.** `POST /billing/checkout` creates a payment whose ID is also the MoMo reference. `POST /billing/payments/:id/confirm` asks MTN for the status and, inside a lock on the person, adds plan days once.

**Not done yet.** The MoMo calls follow MTN's published pattern but have not run against MTN. Payments left pending are checked only when the user returns. Add a scheduled check before launch.

Google Play policy: https://support.google.com/googleplay/android-developer/answer/9858738
