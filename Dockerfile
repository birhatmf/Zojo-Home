# syntax=docker/dockerfile:1.7

# =============================================================================
# Zojo Home - Multi-Stage Production Dockerfile
# Targets:
#   - runner   : Minimal Next.js standalone production runtime (non-root)
#   - migrator : Prisma 7 migration & optional seed runner
# =============================================================================

ARG NODE_VERSION=22-bookworm-slim

# -----------------------------------------------------------------------------
# 1. Base image with pnpm enabled via Corepack
# -----------------------------------------------------------------------------
FROM node:${NODE_VERSION} AS base

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
ENV NEXT_TELEMETRY_DISABLED=1

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/* \
    && corepack enable \
    && corepack prepare pnpm@10 --activate

WORKDIR /app

# -----------------------------------------------------------------------------
# 2. Dependencies stage (installs lockfile deps + runs prisma generate)
# -----------------------------------------------------------------------------
FROM base AS deps

# Build-only dummy URL so prisma.config.ts satisfies env("DATABASE_URL") during postinstall
ENV DATABASE_URL="postgresql://build:build@localhost:5432/zojo_build?schema=public"

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml prisma.config.ts ./
COPY prisma/schema.prisma ./prisma/schema.prisma

RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile

# -----------------------------------------------------------------------------
# 3. Builder stage (builds Next.js standalone output)
# -----------------------------------------------------------------------------
FROM base AS builder

ENV NODE_ENV=production
ENV DATABASE_URL="postgresql://build:build@localhost:5432/zojo_build?schema=public"
ENV AUTH_SECRET="build-time-placeholder-secret-replace-at-runtime"

ARG NEXT_PUBLIC_SITE_URL="http://localhost"
ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL}

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/src/generated ./src/generated
COPY . .

RUN pnpm exec prisma generate && pnpm build

# -----------------------------------------------------------------------------
# 4. Migrator target (runs `prisma migrate deploy` before app starts)
# -----------------------------------------------------------------------------
FROM base AS migrator

ENV NODE_ENV=production

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/src/generated ./src/generated
COPY package.json prisma.config.ts tsconfig.json ./
COPY prisma ./prisma

CMD ["pnpm", "db:deploy"]

# -----------------------------------------------------------------------------
# 5. Runner target (minimal Next.js standalone server, non-root user)
# -----------------------------------------------------------------------------
FROM node:${NODE_VERSION} AS runner

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME="0.0.0.0"
ENV PORT=3000

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system --gid 1001 nodejs \
    && useradd --system --uid 1001 --gid nodejs --home-dir /app nextjs

WORKDIR /app

# Copy Next.js standalone output and static assets
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# Pre-create writable directories for runtime media uploads & Next image cache
RUN mkdir -p /app/storage/media /app/.next/cache/images \
    && chown -R nextjs:nodejs /app/storage /app/.next/cache

USER nextjs

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:3000/robots.txt').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]

CMD ["node", "server.js"]
