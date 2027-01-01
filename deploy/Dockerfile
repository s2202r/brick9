# The whole app (public sites, staff app, admin) as one Next.js server.
# Build from the repo root: docker build -f deploy/Dockerfile -t brick9-api:local .
# No secret is needed at build time, and none may be added: the image is the same for every server.

# ---------- build ----------
FROM node:22-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
# No install scripts: the only one is the Supabase command line tool downloading itself, which the server does not use.
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY . .
# The shared VPS has 8 GB for everybody, so one Node process of the build may not take more than 1.5 GB.
RUN NODE_OPTIONS=--max-old-space-size=1536 npm run build \
  && rm -rf .next/cache \
  && npm prune --omit=dev --ignore-scripts --no-audit --no-fund

# ---------- run ----------
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000
COPY --from=build /app/package.json /app/next.config.ts ./
COPY --from=build /app/node_modules ./node_modules
# Read from disk while running: the letters of the share pictures.
COPY --from=build /app/assets ./assets
# Next.js keeps its page cache in .next/cache, so the unprivileged user must own it.
COPY --from=build --chown=node:node /app/.next ./.next
USER node
EXPOSE 3000
CMD ["node", "node_modules/next/dist/bin/next", "start"]
