# Shared Package Instructions

## Scope

- This package contains framework-neutral TypeScript shared by the extension host and the Svelte Webview.
- It must not depend on `apps/extension` or `packages/webview`.
- Keep this package free of VS Code APIs, DOM APIs, Node side effects, and UI framework code unless there is a deliberate cross-runtime reason.

## Commands

- Package-local verification is `pnpm --filter @git-metrics/shared check`.
- Package-local build is `pnpm --filter @git-metrics/shared build`.
- Package-local tests are included in root `pnpm test` and `pnpm coverage`.
- Prefer root `pnpm check` when changing exported types or behavior used by other packages.

## Package Shape

- `src/model.ts` owns mode ids, settings normalization, and shared view data types.
- `src/dateRanges.ts` mirrors the IntelliJ date range behavior.
- `src/tableText.ts` owns TSV/CSV formatting for copy/export.
- Public imports should use the exported subpaths: `@git-metrics/shared/model`, `@git-metrics/shared/date-ranges`, and `@git-metrics/shared/table-text`.

## Build Rules

- The package currently exports source TypeScript for Vite and tsdown to consume directly.
- `build` is a type-check plus a Turbo output marker; do not add generated JavaScript here unless consumers are changed intentionally.
- Keep the dependency graph one-way: shared can be consumed by extension and webview, but shared must not import either of them.
