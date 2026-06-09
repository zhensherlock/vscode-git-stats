export const MODE_FAST_SUMMARY = "fast_summary" as const;
export const MODE_DETAILED = "detailed" as const;

export type StatsMode = typeof MODE_FAST_SUMMARY | typeof MODE_DETAILED;

export interface GitStatsState {
  mode: StatsMode;
  exclude: string;
  dateRange: string;
  authorFilter: string;
}

export interface StatsTableRow {
  author: string;
  commitCount?: number;
  addedLines: number;
  deletedLines: number;
  modifiedFileCount: number;
}

export interface GitStatsViewData {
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
