# Rules for anyone, or any AI, working on PointMe

PointMe connects people in Kigali with skilled workers nearby. Clients never pay. Workers pay a flat plan after two finished jobs.

## Commands
`pnpm dev`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e` (needs DATABASE_URL pointing at a test database, which it wipes), `pnpm build`

## Where things live
- `packages/shared`: rules, validation, tokens, text. Build it before the apps.
- `apps/api/src`: one folder for each module. Outside services only in `integrations`.
- `apps/web/src/app/api`: gateway that holds sessions in httpOnly cookies.
- `apps/mobile/src/app`: screens by route.

## Never break these
1. A plan limits new offers only. It never blocks a matched job.
2. Exact place and phone are for the two matched people only.
3. Workers never see each other's offers.
4. A payment is real only when the provider says so.
5. Job states change only through `canTransition`, inside a locked transaction.
6. Every table change is a migration that works with the previous release. Add it to `db/migrations.ts`.
7. No phone number, code, token or message text in logs.
8. The mobile app never sells or links to a plan. See `docs/technical/payments.md`.
9. New text exists in Kinyarwanda, English and French.

## Style
TypeScript strict. In the API, imports end in `.js`. Small functions, plain names. Comment only the reason. Test the refusal as well as the success.
