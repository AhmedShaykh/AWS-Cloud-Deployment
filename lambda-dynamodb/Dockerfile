# syntax=docker/dockerfile:1.7

FROM node:24-alpine

# tini = proper PID 1, so Ctrl+C and docker stop shut the app down cleanly
RUN apk add --no-cache tini

WORKDIR /app

ENV PORT=8000

# copy only the package files first, so this layer is cached until dependencies change
COPY --chown=node:node package*.json ./

# npm ci = exact versions from package-lock.json (needs the lock file)
RUN --mount=type=cache,target=/root/.npm \
    npm ci --no-audit --no-fund

COPY --chown=node:node . .

# the "offline" script needs dev dependencies, so NODE_ENV is not set to production
USER node

EXPOSE 8000

# marks the container unhealthy if nothing listens on the port
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "require('net').connect(process.env.PORT||8000,'127.0.0.1').on('connect',()=>process.exit(0)).on('error',()=>process.exit(1))"

ENTRYPOINT ["/sbin/tini", "--"]

# --host 0.0.0.0 is required, otherwise the app is not reachable from outside the container
CMD ["npm", "run", "offline", "--", "--host", "0.0.0.0"]