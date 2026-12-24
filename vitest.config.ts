import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: [
      "packages/core/tests/**/*.test.ts",
      "packages/cli/tests/**/*.test.ts",
      "apps/server/tests/**/*.test.ts",
    ],
    environment: "node",
    testTimeout: 15000,
  },
});
