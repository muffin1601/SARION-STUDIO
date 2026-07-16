import { defineConfig } from "vitest/config";

// Scoped to src/ — the web app has its own vitest.config.ts (with its own
// @/@engine path aliases) and its own `npm test` inside web/, run separately.
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
  },
});
