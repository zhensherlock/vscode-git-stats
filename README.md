# Git Metrics for VS Code

Author-level Git activity statistics inside VS Code.

[![CI][ci-shield]][ci-link]
[![License: MIT][license-shield]][license-link]

Git Metrics turns the local Git history of the current VS Code workspace into a
clear author-level activity report. It is the VS Code implementation of the
[IntelliJ Platform version][intellij-version], and keeps the same core
statistics behavior while using a VS Code Activity Bar webview.

## Features

- **Author-level summaries:** compare authors by lines added, lines deleted,
  modified files, and, in Detailed mode, commits.
- **Flexible date ranges:** use This Week, Last 7 Days, This Month, or a custom
  range entered with `-`, `~`, `to`, or `至` between two `yyyy-MM-dd` dates.
  Clear the date chip to report across all history.
- **Focused filtering:** narrow reports by date range, branch scope, exact
  authors, and workspace-relative paths.
- **Two calculation modes:** use Fast Summary for quick line-based ranking, or
  Detailed when commit counts matter.
- **Noise control:** exclude generated folders, vendor code, build outputs, or
  any workspace-relative paths.
- **Shareable results:** copy selected rows, copy all visible rows, or export
  the visible table to CSV.
- **Privacy-friendly by design:** Git Metrics runs local Git commands only. It
  does not send source code, commit history, file paths, author data, telemetry,
  or statistics to external services.

## Installation

Requirements:

- VS Code 1.120 or newer.
- Git available on `PATH`, or configured through `gitMetrics.gitPath`.
- A folder opened inside a Git work tree.

For local installation from this repository:

```bash
pnpm install
pnpm package
```

The VSIX is written to `apps/extension/git-metrics-<version>.vsix`. Install it
with VS Code's **Extensions: Install from VSIX...** command.

## Usage

1. Open a Git-backed folder in VS Code.
2. Open the **Git Metrics** view from the Activity Bar, or run
   **Git Metrics: Focus View** from the Command Palette.
3. Use the toolbar chips to choose a date range, branch scope, user filter, or
   temporary path include filter. Date presets are available for This Week,
   Last 7 Days, and This Month. Custom input accepts `yyyy-MM-dd - yyyy-MM-dd`,
   `yyyy-MM-dd ~ yyyy-MM-dd`, `yyyy-MM-dd to yyyy-MM-dd`, and
   `yyyy-MM-dd 至 yyyy-MM-dd`.
4. Use **Settings** to choose Fast Summary or Detailed mode, and to add excluded
   paths when needed.
5. Branch scopes include the current branch, `HEAD`, all local branches,
   selected local/remote branches, and a custom revision range such as
   `main..feature`.
6. Click **Refresh**.

Rows can be sorted by clicking table headers. Click a row to select it,
Cmd/Ctrl-click to toggle additional rows, and Shift-click to select a range.
Copy and CSV export operate on the currently visible filtered and sorted table,
matching the IntelliJ version's table behavior.

## Settings

| Setting                  | Default        | Description                                                                |
| ------------------------ | -------------- | -------------------------------------------------------------------------- |
| `gitMetrics.mode`        | `fast_summary` | Default mode for the Git Metrics view.                                     |
| `gitMetrics.exclude`     | empty          | Newline-delimited paths to exclude. Backslashes are normalized to slashes. |
| `gitMetrics.gitPath`     | `git`          | Git executable path used for statistics commands.                          |
| `gitMetrics.defaultMode` | `Top-speed`    | Deprecated legacy setting kept for older VS Code builds.                   |

Stored mode ids are `fast_summary` and `detailed`. Legacy values such as
`Top-speed`, `Advanced`, `Fast Summary`, and `Detailed` are normalized for
compatibility.

## Calculation Modes

Fast Summary mode runs `git log --format=%aN --numstat` for the selected date
range. It reports author, lines added, lines deleted, and modified files, omits
commit counts, and sorts by added lines by default.

Detailed mode parses per-commit `git log --numstat` output. It adds commit
counts, includes the same line and file totals, and sorts by commits by default.

Excluded paths are trimmed, deduplicated, normalized from `\` to `/`, and passed
to Git as pathspec arguments after `--`, for example `.` and
`:(exclude)path/to/generated`.

The toolbar **Paths** filter temporarily includes only specific
workspace-relative files or folders in the current report. Include pathspecs are
validated and passed before excluded pathspecs, matching the IntelliJ version.

## Repository Layout

This repository is a pnpm workspace orchestrated by Turborepo.

| Path                                           | Purpose                                                             |
| ---------------------------------------------- | ------------------------------------------------------------------- |
| `apps/extension`                               | VS Code extension host package, Marketplace manifest, and VSIX.     |
| `apps/extension/src/extension.ts`              | Registers the webview view provider and contributed commands.       |
| `apps/extension/src/gitMetricsViewProvider.ts` | Owns webview state, copy/export actions, settings, and messaging.   |
| `apps/extension/src/gitMetricsService.ts`      | Validates repositories, runs Git, handles timeouts, and parses log. |
| `packages/shared`                              | Framework-neutral models, date ranges, and TSV/CSV formatting.      |
| `packages/webview`                             | Svelte 5 webview app bundled by Vite into extension media assets.   |
| `apps/extension/README.md`                     | Extension Marketplace README.                                       |
| `.github/workflows/ci.yml`                     | Lint, format check, type check, coverage, and VSIX packaging.       |

The webview build writes `packages/webview/dist/main.js` and `main.css`.
`apps/extension/scripts/copy-webview-assets.mjs` copies those files into
`apps/extension/media/` for packaging. Do not edit generated media files by hand.

## Development

Use Node.js `>=22.18.0` and pnpm `10.34.0` through the local toolchain.

```bash
pnpm install
pnpm check
pnpm compile
```

Open this repository in VS Code and press `F5` to launch the Extension
Development Host. The launch configuration runs `pnpm compile` before startup.

Useful commands:

| Command                  | Purpose                                                       |
| ------------------------ | ------------------------------------------------------------- |
| `pnpm dev`               | Run development watchers.                                     |
| `pnpm compile`           | Build the extension host and webview assets.                  |
| `pnpm check`             | Run package-local type checks through Turbo.                  |
| `pnpm lint`              | Lint source and configuration files.                          |
| `pnpm lint:fix`          | Apply safe lint fixes.                                        |
| `pnpm format`            | Format the repository with Prettier.                          |
| `pnpm format:check`      | Verify formatting.                                            |
| `pnpm test`              | Run unit tests.                                               |
| `pnpm coverage`          | Run unit tests with coverage.                                 |
| `pnpm clean`             | Remove generated outputs.                                     |
| `pnpm package`           | Build and package the VSIX under `apps/extension/`.           |
| `pnpm changeset`         | Create release notes for user-facing changes.                 |
| `pnpm changeset:version` | Apply pending changesets and update package release metadata. |

## Packaging and Publishing

The extension package uses `@vscode/vsce`; the root `pnpm package` task writes
`apps/extension/git-metrics-<version>.vsix`.

```bash
pnpm install
pnpm check
pnpm coverage
pnpm package
```

Before publishing:

1. Confirm `publisher` in `apps/extension/package.json` matches the Marketplace
   publisher ID.
2. Create an Azure DevOps Personal Access Token with Marketplace `Manage` scope.
3. Run `pnpm --filter git-metrics exec vsce login <publisher-id>` and paste the
   PAT.
4. Run `pnpm publish`.

You can also upload the generated VSIX manually from the Visual Studio
Marketplace publisher management page.

## Contributing

Contributions are welcome. Open an issue or submit a pull request on
[GitHub][issues-link].

Please follow the [Code of Conduct](CODE_OF_CONDUCT.md). Report security issues
privately through the [Security Policy](SECURITY.md) instead of opening a public
issue.

For code changes:

1. Create a focused branch.
2. Run `pnpm install`.
3. Make the smallest change that fits the existing package boundaries.
4. Keep shared code in `packages/shared` free of VS Code APIs, DOM APIs, Node
   side effects, and UI framework code.
5. Keep webview behavior in `packages/webview/src`; do not hand-edit generated
   `apps/extension/media/main.js` or `apps/extension/media/main.css`.
6. Prefer VS Code APIs for extension host behavior and keep webview CSP strict.
7. Add or update tests when changing shared parsing, date range, table export, or
   Git metrics behavior.
8. For package-visible or user-facing changes, run `pnpm changeset` and select
   `git-metrics`.

Before opening a pull request, run:

```bash
pnpm lint
pnpm format:check
pnpm check
pnpm coverage
```

Run `pnpm package` as well when changes affect packaging, extension metadata,
generated webview assets, or VSIX contents.

Husky runs `pnpm exec lint-staged` on pre-commit and
`pnpm exec commitlint --edit "$1"` on commit messages.

## License

[MIT](apps/extension/LICENSE.txt) (c) MichaelSun.

[ci-link]: https://github.com/zhensherlock/vscode-git-stats/actions/workflows/ci.yml
[ci-shield]: https://img.shields.io/github/actions/workflow/status/zhensherlock/vscode-git-stats/ci.yml?branch=main&color=1677FF&label=ci&labelColor=black&logo=githubactions&logoColor=white&style=flat-square
[intellij-version]: https://github.com/zhensherlock/intellij-platform-git-stats-plugin
[issues-link]: https://github.com/zhensherlock/vscode-git-stats/issues/new/choose
[license-link]: apps/extension/LICENSE.txt
[license-shield]: https://img.shields.io/badge/license-MIT-1677FF?labelColor=black&style=flat-square
