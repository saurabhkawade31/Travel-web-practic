# ==========================================
# Stage 1: Production Dependencies
# ==========================================
FROM node:22-slim AS deps

# Build tools for native addons (e.g., better-sqlite3) kept out of final image
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./

RUN npm ci --omit=dev && npm cache clean --force

# ==========================================
# Stage 2: Application Builder
# ==========================================
FROM node:22-slim AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Build frontend (dist/) + pre-compress static assets (.gz) + bundle TypeScript server & seed script
RUN npm run build && \
    find dist/assets -type f \( -name '*.js' -o -name '*.css' -o -name '*.svg' \) -exec gzip -k -9 {} + && \
    ./node_modules/.bin/esbuild server.ts \
      --bundle \
      --platform=node \
      --format=esm \
      --packages=external \
      --outfile=dist-server/server.mjs && \
    ./node_modules/.bin/esbuild server/seedDummyData.ts \
      --bundle \
      --platform=node \
      --format=esm \
      --packages=external \
      --outfile=dist-server/seed.mjs

# ==========================================
# Stage 3: Hardened Production Runner
# ==========================================
FROM node:22-slim AS runner

# tini for proper PID 1 signal handling (SIGTERM/SIGINT) and zombie reaping
RUN apt-get update && apt-get install -y --no-install-recommends \
    tini \
    && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production \
    PORT=3000 \
    NODE_OPTIONS="--max-old-space-size=512" \
    UV_THREADPOOL_SIZE=8

WORKDIR /app

RUN chown node:node /app

# Copy only runtime artifacts with non-root ownership
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/package.json ./package.json
COPY --from=builder --chown=node:node /app/dist ./dist
COPY --from=builder --chown=node:node /app/dist-server ./dist-server
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/src/assets/images ./src/assets/images

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "dist-server/server.mjs"]
