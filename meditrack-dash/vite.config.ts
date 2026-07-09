import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// The custom "server" entry (src/server.ts) is a Cloudflare Workers fetch
// handler (env-bound /api proxy) used for the Cloudflare deploy target.
// On Vercel we let TanStack Start use its own default server entry instead,
// since Vercel's Build Output detection expects that shape.
const isVercel = !!process.env.VERCEL;

export default defineConfig({
  cloudflare: isVercel ? false : undefined,
  tanstackStart: isVercel ? {} : {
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
