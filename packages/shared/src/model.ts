export const MODE_FAST_SUMMARY = "fast_summary" as const;
export const MODE_DETAILED = "detailed" as const;

export type StatsMode = typeof MODE_FAST_SUMMARY | typeof MODE_DETAILED;

export const BRANCH_SCOPE_CURRENT = "current" as const;
export const BRANCH_SCOPE_HEAD = "head" as const;
export const BRANCH_SCOPE_ALL_LOCAL = "all_local" as const;
export const BRANCH_SCOPE_SELECTED = "selected" as const;
export const BRANCH_SCOPE_CUSTOM = "custom" as const;

export type BranchScopeKind =
  | typeof BRANCH_SCOPE_CURRENT
  | typeof BRANCH_SCOPE_HEAD
  | typeof BRANCH_SCOPE_ALL_LOCAL
  | typeof BRANCH_SCOPE_SELECTED
  | typeof BRANCH_SCOPE_CUSTOM;

export type BranchRefType = "local" | "remote";

export interface BranchRef {
  name: string;
  refName: string;
  type: BranchRefType;
}

export interface BranchInfo {
  currentBranch?: string;
  localBranches: string[];
  remoteBranches: string[];
}

export interface SelectedBranch {
  branchName: string;
  refName: string;
}

export type BranchScope =
  | { type: typeof BRANCH_SCOPE_CURRENT }
  | { type: typeof BRANCH_SCOPE_HEAD }
  | { type: typeof BRANCH_SCOPE_ALL_LOCAL }
  | { type: typeof BRANCH_SCOPE_SELECTED; branches: SelectedBranch[] }
  | { type: typeof BRANCH_SCOPE_CUSTOM; revisionRange: string };

export interface GitMetricsState {
  mode: StatsMode;
  exclude: string;
  dateRange: string;
  authorFilter: string;
  pathFilter: string;
  branchScope: BranchScope;
}

export interface StatsTableRow {
  author: string;
  commitCount?: number;
  addedLines: number;
  deletedLines: number;
  modifiedFileCount: number;
}

export interface GitMetricsViewData {
  mode: StatsMode;
  workspaceName: string;
  workspacePath: string;
  repoPath: string;
  rows: StatsTableRow[];
  generatedAt: string;
}

export interface TableSnapshot {
  headers: string[];
  rows: Array<Array<string | number>>;
}

export const defaultBranchScope: BranchScope = { type: BRANCH_SCOPE_CURRENT };
export const emptyBranchInfo: BranchInfo = { localBranches: [], remoteBranches: [] };

export function normalizeStatsMode(value: unknown): StatsMode {
  if (typeof value !== "string") {
    return MODE_FAST_SUMMARY;
  }

  switch (value.trim().toLowerCase()) {
    case MODE_DETAILED:
    case "detailed":
    case "advanced":
      return MODE_DETAILED;
    case MODE_FAST_SUMMARY:
    case "fast summary":
    case "fast-summary":
    case "top-speed":
    case "topspeed":
      return MODE_FAST_SUMMARY;
    default:
      return MODE_FAST_SUMMARY;
  }
}

export function statsModeLabel(mode: StatsMode): string {
  return mode === MODE_DETAILED ? "Detailed" : "Fast Summary";
}

export function parseExcludePaths(exclude: string): string[] {
  const seen = new Set<string>();
  const paths: string[] = [];

  for (const candidate of exclude.split(/\r?\n|[;,]/)) {
    const path = candidate.trim().replace(/\\/g, "/");
    if (!path || seen.has(path)) {
      continue;
    }
    seen.add(path);
    paths.push(path);
  }

  return paths;
}

export function normalizeExcludeText(value: unknown): string {
  if (typeof value !== "string") {
    return "";
  }
  return parseExcludePaths(value).join("\n");
}

export function parsePathFilterPaths(value: string): string[] {
  return normalizePathFilterPaths(value.split(/\r?\n/));
}

export function normalizePathFilterText(value: unknown): string {
  if (typeof value !== "string") {
    return "";
  }
  return parsePathFilterPaths(value).join("\n");
}

export function normalizePathFilterPaths(paths: Iterable<string>): string[] {
  const seen = new Set<string>();
  const normalizedPaths: string[] = [];

  for (const candidate of paths) {
    const normalizedPath = normalizePathFilterPath(candidate);
    if (!normalizedPath || seen.has(normalizedPath)) {
      continue;
    }
    seen.add(normalizedPath);
    normalizedPaths.push(normalizedPath);
  }

  return normalizedPaths;
}

export function normalizeBranchScope(value: unknown): BranchScope {
  if (!isRecord(value)) {
    return defaultBranchScope;
  }

  switch (value.type) {
    case BRANCH_SCOPE_HEAD:
      return { type: BRANCH_SCOPE_HEAD };
    case BRANCH_SCOPE_ALL_LOCAL:
      return { type: BRANCH_SCOPE_ALL_LOCAL };
    case BRANCH_SCOPE_SELECTED: {
      const branches = Array.isArray(value.branches)
        ? value.branches.map(selectedBranchFromUnknown).filter((branch): branch is SelectedBranch => Boolean(branch))
        : [];
      return branches.length > 0
        ? { type: BRANCH_SCOPE_SELECTED, branches: distinctSelectedBranches(branches) }
        : defaultBranchScope;
    }
    case BRANCH_SCOPE_CUSTOM: {
      const revisionRange = typeof value.revisionRange === "string" ? value.revisionRange.trim() : "";
      return isValidSingleRevision(revisionRange) ? { type: BRANCH_SCOPE_CUSTOM, revisionRange } : defaultBranchScope;
    }
    case BRANCH_SCOPE_CURRENT:
    default:
      return defaultBranchScope;
  }
}

export function selectedBranchFromName(branchName: string): SelectedBranch | undefined {
  const normalized = branchName.trim();
  if (!isValidSingleRevision(normalized)) {
    return undefined;
  }
  return {
    branchName: normalized,
    refName: `refs/heads/${normalized}`
  };
}

export function selectedBranchFromRef(branchRef: BranchRef): SelectedBranch | undefined {
  const branchName = branchRef.name.trim();
  const refName = branchRef.refName.trim();
  if (!isValidSingleRevision(branchName) || !isValidSingleRevision(refName)) {
    return undefined;
  }
  return { branchName, refName };
}

export function selectedBranchesFromRefs(branchRefs: BranchRef[]): BranchScope {
  const branches = distinctSelectedBranches(
    branchRefs.map(selectedBranchFromRef).filter((branch): branch is SelectedBranch => Boolean(branch))
  );
  return branches.length > 0 ? { type: BRANCH_SCOPE_SELECTED, branches } : defaultBranchScope;
}

export function customRevisionRange(value: string): BranchScope | undefined {
  const revisionRange = value.trim();
  return isValidSingleRevision(revisionRange) ? { type: BRANCH_SCOPE_CUSTOM, revisionRange } : undefined;
}

export function selectableBranchRefs(branchInfo: BranchInfo): BranchRef[] {
  return [
    ...branchInfo.localBranches.map((name) => branchRef(name, "local")),
    ...branchInfo.remoteBranches.map((name) => branchRef(name, "remote"))
  ];
}

export function branchRef(name: string, type: BranchRefType): BranchRef {
  return {
    name,
    refName: type === "remote" ? `refs/remotes/${name}` : `refs/heads/${name}`,
    type
  };
}

export function isValidSingleRevision(value: string): boolean {
  const normalized = value.trim();
  return (
    normalized.length > 0 &&
    normalized !== "--" &&
    !normalized.startsWith("-") &&
    !Array.from(normalized).some((character) => /\s/.test(character) || isControlCharacter(character))
  );
}

function normalizePathFilterPath(path: string): string | undefined {
  const normalized = path.trim().replace(/\\/g, "/");
  if (!normalized || normalized.startsWith(":") || normalized.startsWith("/")) {
    return undefined;
  }
  if (/^[A-Za-z]:/.test(normalized)) {
    return undefined;
  }

  const segments = normalized.split("/");
  if (segments.some((segment) => segment === "..")) {
    return undefined;
  }

  const cleaned = segments.filter((segment) => segment && segment !== ".").join("/");
  return cleaned || ".";
}

function selectedBranchFromUnknown(value: unknown): SelectedBranch | undefined {
  if (!isRecord(value)) {
    return undefined;
  }

  const branchName = typeof value.branchName === "string" ? value.branchName.trim() : "";
  const refName = typeof value.refName === "string" ? value.refName.trim() : "";
  if (!isValidSingleRevision(branchName) || !isValidSingleRevision(refName)) {
    return undefined;
  }
  return { branchName, refName };
}

function distinctSelectedBranches(branches: SelectedBranch[]): SelectedBranch[] {
  const seen = new Set<string>();
  const distinctBranches: SelectedBranch[] = [];

  for (const branch of branches) {
    if (seen.has(branch.refName)) {
      continue;
    }
    seen.add(branch.refName);
    distinctBranches.push(branch);
  }

  return distinctBranches;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isControlCharacter(value: string): boolean {
  const code = value.codePointAt(0);
  return code !== undefined && ((code >= 0 && code <= 31) || code === 127);
}
