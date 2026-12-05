# ---- Build stage ----
FROM node:20-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
# VITE_* values are baked into the client bundle at build time. "/api" = same-origin,
# proxied to API_URL by the Node server (server-node.mjs).
ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL
ENV DEPLOY_TARGET=node
RUN npm run build

# ---- Runtime stage ----
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8080

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=builder /app/dist ./dist
COPY server-node.mjs ./server-node.mjs

EXPOSE 8080

# API_URL (runtime): internal/public URL of the API, e.g. http://api:3000. Required for /api to work.
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=5 \
  CMD wget -qO- http://127.0.0.1:8080/ >/dev/null || exit 1

CMD ["node", "server-node.mjs"]
