import { defineConfig } from "vitest/config";

// No passWithNoTests: a run that collects zero tests must be red.
export default defineConfig({
  test: {
    environment: "node",
    include: ["lib/**/*.test.ts"],
    exclude: ["node_modules/**", ".claude/**", ".next/**"],
  },
});
