<img src="docs/images/logo-pine.png" alt="PointMe" width="260">

Good hands, close by. PointMe helps people in Kigali find a skilled worker nearby and agree a price together.

Owner and developer: **Izere Shema Leandre** ([leandre000](https://github.com/leandre000), iamshemaleandre@gmail.com)

| App | Built with | Runs at |
|---|---|---|
| `apps/api` | NestJS, TypeORM, PostgreSQL | http://localhost:4000/docs |
| `apps/web` | Next.js, Tailwind CSS | http://localhost:3000 |
| `apps/mobile` | React Native, Expo | Android emulator or phone |
| `packages/shared` | TypeScript, Zod | Used by all three |

## Start

You need Node.js 22, pnpm 11 (`npm install -g pnpm@11`) and Docker.

```bash
pnpm install
docker compose up -d
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
cp apps/mobile/.env.example apps/mobile/.env
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Sign in at http://localhost:3000 with `0780000002` (client), `0780000003` (plumber) or `0780000001` (staff). The code is printed in the API log.

The mobile app needs Android Studio: `pnpm --filter @pointme/mobile android`. It uses native maps, so it does not run in Expo Go.

## Check

```bash
pnpm lint && pnpm typecheck && pnpm test
DATABASE_URL=postgres://pointme:pointme@localhost:5432/pointme_test pnpm test:e2e
```

## Learn more

[Requirements](docs/06-software-requirements-specification.md), [system design](docs/07-system-design.md), [technical specification](docs/08-technical-specification.md), [handbook](docs/11-engineering-and-operations-handbook.md), [contributing](CONTRIBUTING.md), [rules](AGENTS.md)

© 2026 Izere Shema Leandre. All rights reserved.
