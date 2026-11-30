# LOCAL DEMO ONLY (used by docker compose). Production deploys to Cloudflare Workers via `wrangler`; see README.
FROM node:20-alpine
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# Vite dev server runs on 8080 (forced by @lovable.dev/vite-tanstack-config)
EXPOSE 8080

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
