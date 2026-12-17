# syntax=docker/dockerfile:1
# Build context MUST be the repository root:
#   docker build -f apps/api/Dockerfile -t starter-api .

FROM node:22-bookworm-slim AS base
# fontconfig + Noto fonts: the Open Graph image renderer (src/og, sharp/librsvg) draws text with SYSTEM fonts, and the slim image
# has none, which would render every title as empty boxes. Noto Naskh/Sans Arabic cover Arabic shaping; Noto Sans covers Latin.
# `upgrade` picks up the Debian security fixes published since the node image was last built (util-linux, glibc, zlib, zstd, pam).
# The CI layer cache would otherwise keep serving the packages of the day this layer was first built, so the security
# fixes below never arrive. The workflows pass today's date, which expires the cached layer once a day.
ARG APT_REFRESH=none
RUN apt-get update \
    && apt-get upgrade -y --no-install-recommends \
    && apt-get install -y --no-install-recommends openssl ca-certificates curl fontconfig fonts-noto-core \
    && fc-cache -f \
    && rm -rf /var/lib/apt/lists/*
ENV COREPACK_HOME="/usr/local/share/corepack"
RUN corepack enable && corepack prepare pnpm@9.0.0 --activate
WORKDIR /app

# ---------------------------------------------------------------------------
# Stage 1: deps — install workspace dependencies with layer caching
# ---------------------------------------------------------------------------
FROM base AS deps

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc .nvmrc turbo.json ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/admin/package.json ./apps/admin/package.json
COPY apps/web/package.json ./apps/web/package.json
COPY packages/shared/package.json ./packages/shared/package.json
COPY packages/ui/package.json ./packages/ui/package.json
COPY packages/eslint-config/package.json ./packages/eslint-config/package.json
COPY packages/typescript-config/package.json ./packages/typescript-config/package.json

RUN pnpm install --frozen-lockfile

# ---------------------------------------------------------------------------
# Stage 2: build — build @repo/shared, generate Prisma client, and build API
# ---------------------------------------------------------------------------
FROM deps AS build

COPY packages/typescript-config ./packages/typescript-config
COPY packages/eslint-config ./packages/eslint-config
COPY packages/shared ./packages/shared
COPY apps/api ./apps/api

RUN pnpm --filter @repo/shared build \
    && pnpm --filter @repo/api build

# Ship production dependencies only. prisma, ts-node, typescript and tsconfig-paths are runtime tools here (migrate deploy and
# `pnpm seed`), so they are regular dependencies; test runners, linters and bundlers (vitest, esbuild, faker, eslint) stay behind.
RUN CI=true pnpm prune --prod

# ---------------------------------------------------------------------------
# Stage 3: runtime — minimal Debian/glibc image running as non-root user
# ---------------------------------------------------------------------------
FROM base AS runtime

ENV NODE_ENV=production
ENV APP_PORT=3001
ENV PATH="/app/node_modules/.bin:${PATH}"

COPY --from=build --chown=node:node /app/package.json /app/pnpm-workspace.yaml /app/.npmrc ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
# pnpm keeps the workspace links (@repo/shared, @repo/ui) in each package's OWN node_modules, not in the root
# one. Without these the image starts with "Cannot find module '@repo/shared'".
COPY --from=build --chown=node:node /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=build --chown=node:node /app/packages/shared/node_modules ./packages/shared/node_modules
COPY --from=build --chown=node:node /app/packages/typescript-config ./packages/typescript-config
COPY --from=build --chown=node:node /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=build --chown=node:node /app/packages/shared/dist ./packages/shared/dist
COPY --from=build --chown=node:node /app/apps/api/package.json ./apps/api/package.json
COPY --from=build --chown=node:node /app/apps/api/tsconfig.json ./apps/api/tsconfig.json
COPY --from=build --chown=node:node /app/apps/api/dist ./apps/api/dist
COPY --from=build --chown=node:node /app/apps/api/prisma ./apps/api/prisma
# `pnpm seed` (docker compose run --rm api pnpm seed) runs prisma/seed.ts through ts-node, and the seed imports helpers
# from src/ (e.g. the placeholder-password check); without the sources it dies with TS2307 "Cannot find module".
COPY --from=build --chown=node:node /app/apps/api/src ./apps/api/src
COPY --from=build --chown=node:node /app/apps/api/public ./apps/api/public
COPY --from=build --chown=node:node /app/apps/api/docker-entrypoint.sh ./apps/api/docker-entrypoint.sh

RUN sed -i 's/\r$//' /app/apps/api/docker-entrypoint.sh \
    && chmod +x /app/apps/api/docker-entrypoint.sh

# Local-disk uploads (STORAGE_DRIVER=local, the default without S3 credentials) are written here; mount a volume on it.
RUN mkdir -p /app/apps/api/storage && chown node:node /app/apps/api/storage

# npm is never used at runtime (pnpm comes from corepack); removing it drops its bundled dependencies from the image.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx

WORKDIR /app/apps/api
USER node

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD curl -fsS http://localhost:3001/api/health >/dev/null || exit 1

ENTRYPOINT ["/app/apps/api/docker-entrypoint.sh"]
CMD ["node", "dist/main"]
