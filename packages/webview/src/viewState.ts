import {
  MODE_DETAILED,
  MODE_FAST_SUMMARY,
  defaultBranchScope,
  normalizeBranchScope,
  normalizeExcludeText,
  normalizePathFilterText,
  type GitMetricsState,
  type BranchScope,
  type StatsMode
} from "@git-metrics/shared/model";

export function normalizeViewState(state: Partial<GitMetricsState> | undefined): GitMetricsState {
  return {
    mode: state?.mode === MODE_DETAILED ? MODE_DETAILED : MODE_FAST_SUMMARY,
    exclude: normalizeExcludeText(state?.exclude ?? ""),
    dateRange: state?.dateRange ?? "",
    authorFilter: state?.authorFilter ?? "",
    pathFilter: normalizePathFilterText(state?.pathFilter ?? ""),
    branchScope: normalizeBranchScope(state?.branchScope ?? defaultBranchScope)
  };
}

export function viewStateFromValues(
  mode: StatsMode,
  exclude: string,
  dateRange: string,
  authorFilter: string,
  pathFilter: string,
  branchScope: BranchScope
): GitMetricsState {
  return {
    mode: mode === MODE_DETAILED ? MODE_DETAILED : MODE_FAST_SUMMARY,
    exclude: normalizeExcludeText(exclude),
    dateRange: dateRange.trim(),
    authorFilter: authorFilter.trim(),
    pathFilter: normalizePathFilterText(pathFilter),
    branchScope: normalizeBranchScope(branchScope)
  };
}
