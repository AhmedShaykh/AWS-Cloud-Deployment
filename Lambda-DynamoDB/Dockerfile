FROM node:24-alpine

RUN apk add --no-cache tini

WORKDIR /app

ENV PORT=8000

COPY --chown=node:node package*.json ./

RUN --mount=type=cache,target=/root/.npm \
    npm ci --no-audit --no-fund

COPY --chown=node:node . .

USER node

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "require("net").connect(process.env.PORT||8000,"127.0.0.1").on("connect",()=>process.exit(0)).on("error",()=>process.exit(1))"

ENTRYPOINT ["/sbin/tini", "--"]

CMD ["npm", "run", "offline", "--", "--host", "0.0.0.0"]