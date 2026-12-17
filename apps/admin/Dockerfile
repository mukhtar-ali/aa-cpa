# syntax=docker/dockerfile:1
# Build context MUST be the repository root:
#   docker build -f apps/admin/Dockerfile --build-arg VITE_API_URL=http://localhost:3001 -t starter-admin .

FROM node:22-bookworm-slim AS deps
ENV COREPACK_HOME="/usr/local/share/corepack"
RUN corepack enable && corepack prepare pnpm@9.0.0 --activate
WORKDIR /app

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
# Stage 2: build — build @repo/shared and Vite SPA with baked VITE_API_URL
# ---------------------------------------------------------------------------
FROM deps AS build

COPY packages/typescript-config ./packages/typescript-config
COPY packages/eslint-config ./packages/eslint-config
COPY packages/shared ./packages/shared
COPY apps/admin ./apps/admin

ARG VITE_API_URL=http://localhost:3001
ENV VITE_API_URL=${VITE_API_URL}

RUN pnpm --filter @repo/shared build \
    && pnpm --filter @repo/admin build

# ---------------------------------------------------------------------------
# Stage 3: runtime — static file serving with nginx:1.29-alpine
# ---------------------------------------------------------------------------
FROM nginx:1.29-alpine AS runtime

# Pick up the Alpine security fixes published since the nginx image was last built (musl, openssl, curl, libxml2, busybox, ...).
# The CI layer cache would otherwise keep serving the packages of the day this layer was first built, so the fixes never
# arrive. The workflows pass today's date (APT_REFRESH, as in the api and web Dockerfiles), which expires the layer daily.
ARG APT_REFRESH=none
RUN apk upgrade --no-cache

# Rendered at container start by the nginx image (envsubst); ADMIN_HSTS must exist, or the literal ${ADMIN_HSTS} would be sent.
ENV ADMIN_HSTS=""
COPY apps/admin/nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /app/apps/admin/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
