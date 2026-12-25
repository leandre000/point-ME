# Contributing

1. Take an issue. Branch from `main`: `feat/short-name`, `fix/short-name` or `chore/short-name`.
2. Write a failing test, then the change.
3. Run `pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e`.
4. Commit as `feat(api): expire old offers`.
5. Open a pull request to `main` and fill in the template. CI must pass. Squash and merge.
6. `main` deploys to staging. A pull request from `main` to `production`, merged with a merge commit, releases to users.

Never push to `main` or `production` directly. Never commit a secret. Read [AGENTS.md](AGENTS.md) for the rules that must not break.
