# Hazri API production image. Built and pushed to GHCR by .github/workflows/deploy.yml.
# Local build: npm run docker:build   (CI builds for linux/amd64, which Render requires)

ARG NODE_VERSION=24

# ---- base: shared settings ---------------------------------------------------
FROM node:${NODE_VERSION}-alpine AS base
WORKDIR /app
ENV NPM_CONFIG_UPDATE_NOTIFIER=false \
    NPM_CONFIG_FUND=false \
    NPM_CONFIG_AUDIT=false

# ---- deps: all dependencies (cached until package files change) ---------------
FROM base AS deps
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --ignore-scripts

# ---- build: prisma generate + nest build --------------------------------------
FROM deps AS build
COPY . .
# `npm run build` runs `prebuild` first, which is `prisma generate`.
RUN npm run build

# ---- prod-deps: runtime dependencies only --------------------------------------
FROM base AS prod-deps
COPY package.json package-lock.json ./
# --omit=optional drops the Prisma CLI, Studio and TypeScript, which npm otherwise
# pulls in as optional peers of @prisma/client. Then remove the query compilers for
# databases we do not use and source maps (about 380 MB -> 65 MB).
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --omit=optional --ignore-scripts \
 && find node_modules/@prisma/client/runtime -type f \
      \( -name '*mysql*' -o -name '*sqlite*' -o -name '*sqlserver*' -o -name '*cockroachdb*' \) -delete \
 && find node_modules -type f -name '*.map' -delete

# ---- runtime: small, non-root ---------------------------------------------------
FROM node:${NODE_VERSION}-alpine AS runtime
WORKDIR /app
RUN apk add --no-cache tini

ARG APP_VERSION=dev
ENV NODE_ENV=production \
    PORT=4000 \
    APP_VERSION=${APP_VERSION}

COPY --chown=node:node package.json ./
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist

USER node
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/health" > /dev/null || exit 1

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "dist/main.js"]
