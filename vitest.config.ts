import path from "node:path";
import { defineConfig } from "vitest/config";

/*
 * Unit tests live in tests/unit/**. They run in a plain Node environment:
 * no browser, no network, no database. Integration and end-to-end coverage
 * (Playwright) is configured separately in playwright.config.ts.
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
  },
});
