# syntax=docker/dockerfile:1.7

# ---------- base: node + yarn (corepack) ----------
FROM node:22-alpine AS base
WORKDIR /app
RUN corepack enable

# ---------- deps: all dependencies (needed to build) ----------
FROM base AS deps
COPY package.json yarn.lock* .yarnrc.yml* ./
RUN --mount=type=cache,target=/usr/local/share/.cache/yarn \
    yarn install --frozen-lockfile

# ---------- build: compile TypeScript to dist ----------
FROM deps AS build
COPY . .
RUN yarn build

# ---------- prod-deps: only production dependencies ----------
FROM base AS prod-deps
COPY package.json yarn.lock* .yarnrc.yml* ./
RUN --mount=type=cache,target=/usr/local/share/.cache/yarn \
    yarn install --frozen-lockfile --production

# ---------- run: small final image ----------
FROM node:22-alpine AS runner

# tini = proper PID 1, so Ctrl+C and docker stop shut the app down cleanly
RUN apk add --no-cache tini

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8000

COPY --chown=node:node package.json ./
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist

USER node

EXPOSE 8000

# marks the container unhealthy if nothing listens on the port
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "require('net').connect(process.env.PORT||8000,'127.0.0.1').on('connect',()=>process.exit(0)).on('error',()=>process.exit(1))"

ENTRYPOINT ["/sbin/tini", "--"]

CMD ["node", "dist/main"]