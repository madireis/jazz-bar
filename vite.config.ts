import { defineConfig } from "@lovable.dev/vite-tanstack-config";

const base = process.env.GITHUB_PAGES === "true" || process.env.NODE_ENV === "production"
  ? "/jazz-bar/"
  : "/";

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
    spa: {
      enabled: true,
      prerender: {
        outputPath: "/index.html",
      },
    },
  },
  vite: {
    base,
  },
});
