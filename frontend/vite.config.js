import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  return {
    server: {
      fs: {
        deny: [
          ".env",
          ".env.*",
          "*.{crt,pem}",
          "**/.git/**",
          "**/.expos-local/**",
          "**/.expos-auth-test/**",
        ],
      },
    },
    plugins: [
      react(),
      {
        name: "expos-local-market",
        apply: "serve",
        async configureServer(server) {
          if (!env.VITE_SUPABASE_URL && !env.VITE_SUPABASE_PUBLISHABLE_KEY) {
            const { localMarket } = await import("./local-market.mjs");
            localMarket(server);
          }
        },
      },
    ],
  };
});
