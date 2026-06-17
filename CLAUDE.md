# CLAUDE.md - Git Metrics Workspace

Use `AGENTS.md` as the primary project instruction file.

When working in a workspace package, also follow the nearest nested `AGENTS.md` before making changes.

## Claude-Specific Behavior

- Prefer small, reviewable changes.
- Before large refactors, summarize the impact and likely touched workspace packages.
- After code changes, run the most relevant pnpm checks from `AGENTS.md`; default to `pnpm check`.
- Run `pnpm package` when changes affect Marketplace metadata, packaged assets, or release readiness.
- Keep shared repository guidance in `AGENTS.md`; keep this file as a lightweight Claude entrypoint.
