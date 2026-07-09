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

# Reuse the builder's node_modules so the Prisma CLI, dotenv and the generated
# client (node_modules/.prisma) are all present at runtime. `migrate deploy`
# reads prisma.config.ts (TypeScript) natively — Prisma 7 bundles its own TS
# loader, so ts-node is NOT required.
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts

EXPOSE 3000

# Apply pending migrations, then start the compiled server (entry is dist/main.js).
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main"]
