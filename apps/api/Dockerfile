# Build from the repository root: docker build -f apps/api/Dockerfile .
FROM node:22-slim AS build
RUN npm install -g pnpm@11.29.1
WORKDIR /repo
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter @pointme/api...
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm --filter @pointme/shared build && pnpm --filter @pointme/api build && pnpm --filter @pointme/api --prod --legacy deploy /out

FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /app
# The server never installs anything, so the package managers and their known holes stay out.
RUN rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /opt/yarn* /usr/local/bin/yarn*
COPY --from=build --chown=node:node /out ./
USER node
EXPOSE 4000
# Migrations run before the server starts, so new code never meets an old schema.
CMD ["sh", "-c", "node node_modules/typeorm/cli.js migration:run -d dist/db/data-source.js && exec node dist/main.js"]
