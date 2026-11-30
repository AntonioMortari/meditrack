import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// Production target: Cloudflare Workers. The custom "server" entry (src/server.ts) is a
// Workers fetch handler that proxies /api/* to the API (API_URL var in wrangler.jsonc).
export default defineConfig({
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
