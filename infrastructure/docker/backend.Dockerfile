# Hardened, layer-cached multi-stage Dockerfile for all 14 FilmLab NestJS apps (1 API Gateway + 13 Business Microservices)
# Layer optimization: ARG SERVICE_NAME is placed AFTER npm ci and prisma generate so BuildKit shares those layers across all 14 images.
FROM node:24.24.0-alpine3.25 AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund --fetch-retries=5 --fetch-retry-mintimeout=2000

COPY . .
RUN npm run prisma:generate:core

ARG SERVICE_NAME=api-gateway
RUN npx nest build ${SERVICE_NAME} && npm prune --omit=dev --ignore-scripts

FROM node:24.24.0-alpine3.25 AS runner
ARG SERVICE_NAME=api-gateway
ENV NODE_ENV=development
ENV SERVICE_NAME=${SERVICE_NAME}
WORKDIR /app

RUN apk update && apk upgrade --no-cache && \
    rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
           /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg && \
    addgroup -S filmlab && adduser -S filmlab -G filmlab
COPY --from=builder --chown=filmlab:filmlab /app/package.json ./
COPY --from=builder --chown=filmlab:filmlab /app/register-paths.js ./
COPY --from=builder --chown=filmlab:filmlab /app/node_modules ./node_modules
COPY --from=builder --chown=filmlab:filmlab /app/dist ./dist
COPY --from=builder --chown=filmlab:filmlab /app/prisma ./prisma

USER filmlab
HEALTHCHECK --interval=10s --timeout=5s --start-period=10s --retries=6 \
  CMD wget -qO- http://127.0.0.1:${PORT:-3000}/health || exit 1

CMD ["sh", "-c", "node -r ./register-paths.js dist/apps/${SERVICE_NAME}/apps/${SERVICE_NAME}/src/main.js"]
