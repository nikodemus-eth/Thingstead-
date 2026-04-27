import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { createReadStream, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import process from "node:process";

const require = createRequire(import.meta.url);
const sqliteWasmPath = require.resolve("@sqlite.org/sqlite-wasm/sqlite3.wasm");
const sqliteWasmRoute = "/assets/sqlite3.wasm";

function sqliteWasmAssetPlugin() {
  return {
    name: "thingstead-sqlite-wasm-asset",
    configureServer(server) {
      server.middlewares.use(sqliteWasmRoute, (_req, res) => {
        res.setHeader("Content-Type", "application/wasm");
        createReadStream(sqliteWasmPath).pipe(res);
      });
    },
    closeBundle() {
      const assetsDir = join(process.cwd(), "dist", "assets");
      mkdirSync(assetsDir, { recursive: true });
      writeFileSync(join(assetsDir, "sqlite3.wasm"), readFileSync(sqliteWasmPath));
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    sqliteWasmAssetPlugin(),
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
    pool: "threads",
    isolate: true,
    fileParallelism: false,
    maxWorkers: 1,
    hookTimeout: 30000,
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      include: [
        "server/audit-log.mjs",
        "server/conflict.mjs",
        "server/quiet-seed-demo.mjs",
        "src/utils/canonicalJson.js",
        "src/utils/sovereigntyDemoBridge.js",
        "src/utils/writeIntent.js",
      ],
      exclude: [
        "src/test/**",
        "src/**/*.test.{js,jsx}",
        "src/**/*.spec.{js,jsx}",
        "dist/**",
        "coverage/**",
        "evidence/**",
        "node_modules/**",
      ],
      thresholds: {
        lines: 100,
        functions: 100,
        branches: 100,
        statements: 100,
      },
    },
  },
});
