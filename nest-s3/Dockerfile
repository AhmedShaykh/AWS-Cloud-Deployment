FROM node:22-alpine AS build

WORKDIR /app

RUN corepack enable

COPY package.json yarn.lock* .yarnrc.yml* ./

RUN yarn install --frozen-lockfile

COPY . .

RUN yarn build

# ---------- run ----------
FROM node:22-alpine

WORKDIR /app

ENV NODE_ENV=production

COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist

USER node

EXPOSE 8000

CMD ["node", "dist/main"]