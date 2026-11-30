# ---- Build stage ----
FROM node:20-alpine AS builder
WORKDIR /app

# Install ALL dependencies (incl. dev: nest CLI, prisma CLI, dotenv)
COPY package*.json ./
RUN npm ci

# Generate Prisma client and compile TypeScript (-> dist/main.js)
COPY . .
RUN npx prisma generate
RUN npm run build

# ---- Runtime stage ----
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
# Institution time zone for any code that uses the process's local time (reports, logs).
RUN apk add --no-cache tzdata
ENV TZ=America/Sao_Paulo

# Reuse the builder's node_modules so the Prisma CLI, dotenv and the generated
# client (node_modules/.prisma) are all present at runtime. `migrate deploy`
# reads prisma.config.ts (TypeScript) natively — Prisma 7 bundles its own TS
# loader, so ts-node is NOT required.
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/tsconfig.json ./tsconfig.json
# The seed (ts-node) imports the shared time helpers from source.
COPY --from=builder /app/src/shared/time.ts ./src/shared/time.ts

EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=3s --start-period=40s --retries=5 \
  CMD wget -qO- http://127.0.0.1:${PORT:-3000}/health >/dev/null || exit 1

# Apply migrations, seed only if the database is empty, then start the compiled server.
CMD ["sh", "-c", "npx prisma migrate deploy && if [ \"$SEED_ON_START\" = \"true\" ]; then SEED_ONLY_IF_EMPTY=true npm run seed; fi && node dist/main"]
