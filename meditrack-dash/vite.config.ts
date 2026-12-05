import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// The custom "server" entry (src/server.ts) is a fetch handler that proxies /api/* to the API
// (API_URL). Two build targets:
//  - default: Cloudflare Workers (API_URL var in wrangler.jsonc);
//  - DEPLOY_TARGET=node: plain Node server for Docker/Coolify (see Dockerfile and server-node.mjs).
const nodeTarget = process.env.DEPLOY_TARGET === "node";

export default defineConfig({
  cloudflare: nodeTarget ? false : undefined,
  tanstackStart: {
    server: { entry: "server" },
  },
  vite: {
    server: {
      allowedHosts: true,
      proxy: {
        "/api": {
          target: process.env.API_URL ?? "http://localhost:3000",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api/, ""),
        },
      },
    },
  },
});
