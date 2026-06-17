# Webview Package Instructions

## Scope

- This package contains the Svelte 5 Webview app bundled by Vite.
- It runs inside a VS Code Webview, not a normal browser page.
- Read the root `AGENTS.md` together with this file before changing Webview behavior.

## Commands

- Package-local verification is `pnpm --filter @git-metrics/webview check`.
- Package-local build is `pnpm --filter @git-metrics/webview build`.
- Package-local watcher is `pnpm --filter @git-metrics/webview dev`.
- Prefer root `pnpm compile` when you need extension `media/main.js` and `media/main.css` refreshed.

## Package Shape

- `src/main.ts` mounts the Svelte app.
- `src/App.svelte` coordinates view state, message handling, and composed UI.
- `src/components/` contains the Webview UI components.
- `src/vscode.ts` wraps VS Code Webview API access.
- `src/types.ts` should stay aligned with shared model types and extension messages.
- `src/datePresets.ts`, `src/table.ts`, and `src/viewState.ts` hold Webview-side behavior that should remain independent of the extension host.

## Build Rules

- Vite outputs to `packages/webview/dist`.
- The extension package copies `dist/main.js` and `dist/main.css` into `apps/extension/media`.
- Do not edit `apps/extension/media/main.js` or `apps/extension/media/main.css` by hand.
- Keep runtime dependencies minimal; Vite should bundle `@git-metrics/shared` into the Webview asset.

## Svelte And Webview Rules

- Use Svelte 5 patterns already present in this package.
- After editing `.svelte` files, run the Svelte autofixer from the local `svelte-code-writer` skill before final verification.
- Use VS Code CSS variables for color, typography, and focus styling.
- Avoid external network assets and runtime fetches; the Webview should work under a strict CSP.
- Do not use Node-only APIs in Webview code.
