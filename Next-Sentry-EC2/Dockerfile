FROM node:22-alpine

RUN apk add --no-cache libc6-compat

WORKDIR /app

RUN corepack enable

COPY package.json yarn.lock ./

COPY prisma ./prisma

COPY prisma.config.js ./

RUN yarn install --frozen-lockfile

COPY . .

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN yarn build

USER node

EXPOSE 3000

CMD ["yarn", "start"]