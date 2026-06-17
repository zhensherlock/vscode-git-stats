import path from "node:path";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [svelte()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    cssCodeSplit: false,
    sourcemap: false,
    target: "es2022",
    lib: {
      entry: path.resolve(__dirname, "src/main.ts"),
      formats: ["iife"],
      name: "GitMetricsWebview",
      fileName: () => "main.js"
    },
    rollupOptions: {
      output: {
        assetFileNames: "main[extname]"
      }
    }
  }
});
