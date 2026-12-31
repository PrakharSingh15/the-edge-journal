FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY build.mjs ./
COPY src ./src
COPY public ./public
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /app
RUN mkdir /data && chown node:node /data
COPY --from=build /app/public ./public
COPY src/*.mjs ./src/
COPY server.mjs storage.mjs web-coach.mjs backup.mjs beta.mjs *.txt ./
ENV NODE_ENV=production PORT=8080 EDGE_WEB_CONTAINER=1 EDGE_WEB_DATA=/data/web
USER node
EXPOSE 8080
CMD ["node","server.mjs"]
