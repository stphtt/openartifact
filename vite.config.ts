import { cloudflare } from "@cloudflare/vite-plugin";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    // Must come before react(): it generates the route tree and splits route code.
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
      routesDirectory: "web/routes",
      generatedRouteTree: "web/routeTree.gen.ts",
    }),
    react(),
    // The Worker entry stays src/index.js (wrangler.jsonc `main`); the SPA is its static assets.
    cloudflare(),
  ],
  server: {
    // The dev server serves the repo root; keep credential files off it.
    // `deny` replaces Vite's defaults, so they are repeated here.
    fs: { deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", ".dev.vars", ".dev.vars.*"] },
  },
});
