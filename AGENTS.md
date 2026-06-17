# Repository Instructions

## Commands

- Use Node.js `>=22.18.0` with the local pnpm toolchain; this extension targets VS Code `^1.120.0`.
- Install dependencies with `pnpm install`.
- Main local verification is `pnpm check`; Turbo runs package-local checks.
- Lint source and config files with `pnpm lint`; auto-fix with `pnpm lint:fix`.
- Format files with `pnpm format`; verify formatting with `pnpm format:check`.
- Run unit tests with `pnpm test`; run coverage with `pnpm coverage`.
- Clean generated files with `pnpm clean`.
- Build emitted extension host and Webview files with `pnpm compile` or `pnpm build`.
- Run development watchers with `pnpm dev`.
- Create release notes with `pnpm changeset` for user-facing changes.
- Apply pending changesets with `pnpm changeset:version`; this updates package versions and generated package-local changelogs when present.
- Package a VSIX with `pnpm package`; it writes `apps/extension/git-metrics-<version>.vsix`.
- Publish with `pnpm publish` only after logging in with `pnpm --filter git-metrics exec vsce login <publisher-id>`.
- Husky runs `pnpm exec lint-staged` on pre-commit and `pnpm exec commitlint --edit "$1"` on commit messages.
- GitHub Actions CI runs lint, format check, type check, coverage, and VSIX packaging.

## Project Shape

- This is a pnpm workspace orchestrated by Turborepo.
- `AGENTS.md` is the source of truth for repository and package instructions.
- `CLAUDE.md`, when present, should stay as a lightweight tool-specific entrypoint and should not duplicate engineering rules.
- Each workspace package has its own `AGENTS.md`; read the nearest nested file together with this root file before changing package-local code.
- `apps/extension/src/extension.ts` registers the Webview view provider and commands.
- `apps/extension/src/gitMetricsViewProvider.ts` owns the Activity Bar Webview, state persistence, copy/export actions, and VS Code command integration.
- `apps/extension/src/gitMetricsService.ts` validates the workspace/repository, builds Git commands, executes Git with timeouts, and parses `git log --numstat` output.
- `packages/shared/src/model.ts` owns mode ids, settings normalization, and shared view data types.
- `packages/shared/src/dateRanges.ts` mirrors the IntelliJ date range behavior.
- `packages/shared/src/tableText.ts` owns TSV/CSV formatting for copy/export.
- `packages/webview/src` owns the Svelte Webview app.
- `packages/webview` builds `apps/extension/media/main.js` and `apps/extension/media/main.css` with Vite.
- `apps/extension` builds `apps/extension/out/extension.js` with tsdown; keep `vscode` in `deps.neverBundle` and bundle `@git-metrics/shared` via `deps.alwaysBundle`.

## Git Metrics Behavior

- Stored mode ids are `fast_summary` and `detailed`; normalize legacy values such as `Top-speed`, `Advanced`, `Fast Summary`, and `Detailed`.
- Excluded paths are trimmed, deduplicated, and normalized from `\` to `/`; the user-facing format is one path per line.
- Build Git pathspecs as argument-list entries after `--`, for example `.`, `:(exclude)path`; do not join commands into a shell string or add shell quoting.
- Fast Summary mode omits commit count and sorts by added lines.
- Detailed mode includes commit counts and parses per-commit file stats.
- Git repo checks time out after 10 seconds; Git log commands time out after 60 seconds and collect stderr with stdout for diagnostics.
- Treat an empty repository Git log error containing `does not have any commits yet` as a successful empty result.

## VS Code UI Guidelines

- Prefer VS Code contributed commands, views, configuration, `vscode.window`, `vscode.workspace`, and `vscode.env.clipboard` APIs over custom host-side workarounds.
- Webview UI must use VS Code CSS variables and keep the CSP strict; scripts should be loaded from `media/main.js` with a nonce.
- Keep Webview runtime dependencies minimal; Vite should bundle `@git-metrics/shared` into `media/main.js`.
- Table export and copy should operate on the currently visible filtered/sorted rows, matching the IntelliJ table behavior.

## Release Workflow

- For package-visible changes, create a changeset with `pnpm changeset` and select `git-metrics`.
- Run `pnpm changeset:version` to apply pending changesets; this updates `apps/extension/package.json` and generates or updates `apps/extension/CHANGELOG.md` when release notes exist.
- Run `pnpm lint` and `pnpm format:check`.
- Run `pnpm check`.
- Run `pnpm coverage`.
- Run `pnpm package` and install the VSIX locally for a smoke test.
- Publish with `pnpm publish` after `pnpm --filter git-metrics exec vsce login <publisher-id>`.
