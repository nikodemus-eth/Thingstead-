import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import process from "node:process";

export default defineConfig({
  plugins: [
    react(),
    // Cross-origin isolation headers required by @sqlite.org/sqlite-wasm
    // for SharedArrayBuffer / OPFS support.
    {
      name: "configure-response-headers",
      configureServer(server) {
        server.middlewares.use((_req, res, next) => {
          res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
          res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
          next();
        });
      },
    },
  ],
  optimizeDeps: {
    exclude: ["@sqlite.org/sqlite-wasm"],
  },
  assetsInclude: ["**/*.wasm"],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/react-dom") || id.includes("node_modules/react/")) {
            return "vendor";
          }
          if (id.includes("node_modules/framer-motion")) {
            return "motion";
          }
        },
      },
    },
  },
  server: process.env.AI_AGENT_PLATFORM_API_PROXY
    ? {
        proxy: {
          "/api": {
            target: process.env.AI_AGENT_PLATFORM_API_PROXY,
            changeOrigin: true,
          },
        },
      }
    : undefined,
  test: {
    include: ["src/**/*.{test,spec}.{js,jsx,ts,tsx}"],
    environment: "jsdom",
    setupFiles: ["./src/test/setup.js"],
    globals: true,
    restoreMocks: true,
    clearMocks: true,
  },
});
