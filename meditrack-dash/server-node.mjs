// Production Node server for Docker/Coolify (build with DEPLOY_TARGET=node).
// Serves the static client build and delegates everything else (including the /api proxy
// to API_URL) to the same fetch handler used on Cloudflare Workers (src/server.ts).
import { serve } from "srvx";
import { serveStatic } from "srvx/static";
import server from "./dist/server/server.js";

const port = Number(process.env.PORT ?? 8080);
const env = { API_URL: process.env.API_URL };

if (!env.API_URL) {
  console.warn("API_URL is not set: /api requests will NOT be proxied to the backend.");
}

serve({
  port,
  hostname: "0.0.0.0",
  middleware: [serveStatic({ dir: "./dist/client" })],
  fetch: (request) => server.fetch(request, env, {}),
});
