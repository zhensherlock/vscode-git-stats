import { defineConfig } from "tsdown";

export default defineConfig({
  entry: {
    extension: "src/extension.ts"
  },
  outDir: "out",
  format: "cjs",
  platform: "node",
  target: "node18",
  clean: true,
  sourcemap: true,
  dts: false,
  outExtensions: () => ({ js: ".js" }),
  deps: {
    neverBundle: ["vscode"],
    alwaysBundle: ["@git-metrics/shared"]
  }
});
