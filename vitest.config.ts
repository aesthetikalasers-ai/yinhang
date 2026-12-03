import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url))
    }
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    restoreMocks: true,
    clearMocks: true,
    // The integration suite talks to a hosted Postgres; the first connection
    // (TLS + pooler) can take a few seconds on its own.
    testTimeout: 30_000,
    hookTimeout: 120_000
  }
});
