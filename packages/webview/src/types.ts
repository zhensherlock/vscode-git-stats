import type { BranchInfo, GitMetricsState, GitMetricsViewData } from "@git-metrics/shared/model";

export type SortKey = "author" | "commitCount" | "addedLines" | "deletedLines" | "modifiedFileCount";
export type SortDirection = "asc" | "desc";
export type SnapshotAction = "copySelected" | "copyAll" | "exportCsv";
export type DatePreset = "thisWeek" | "lastSevenDays" | "thisMonth";

export interface SortState {
  key: SortKey;
  direction: SortDirection;
}

export interface Column {
  key: SortKey;
  title: string;
  numeric: boolean;
}

export interface StatePanelData {
  title: string;
  message: string;
  details?: string;
  severity?: "error" | "info";
}

export interface SummaryTotals {
  authors: number;
  commits: number;
  added: number;
  deleted: number;
  files: number;
}

export type HostMessage =
  | { type: "loading"; payload?: Partial<GitMetricsState> }
  | { type: "result"; payload: { state?: Partial<GitMetricsState>; result: GitMetricsViewData } }
  | { type: "state"; payload: StatePanelData & { state?: Partial<GitMetricsState> } }
  | { type: "branchInfo"; payload: BranchInfo }
  | { type: "pathsSelected"; payload: { pathFilter: string } }
  | { type: "requestSnapshot"; payload?: { action?: SnapshotAction } };
