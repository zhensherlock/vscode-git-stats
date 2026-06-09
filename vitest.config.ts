import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: ["packages/shared"],
    reporters: ["default"],
    coverage: {
      provider: "v8",
      include: ["packages/shared/src/**/*.ts"],
      exclude: ["**/*.test.ts"],
      reporter: ["text", "json", "lcov", "clover"]
    }
  }
});
