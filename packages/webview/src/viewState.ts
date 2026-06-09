import {
  MODE_DETAILED,
  MODE_FAST_SUMMARY,
  normalizeExcludeText,
  type GitStatsState,
  type StatsMode
} from "@git-stats/shared/model";

export function normalizeViewState(state: Partial<GitStatsState> | undefined): GitStatsState {
  return {
    mode: state?.mode === MODE_DETAILED ? MODE_DETAILED : MODE_FAST_SUMMARY,
    exclude: normalizeExcludeText(state?.exclude ?? ""),
    dateRange: state?.dateRange ?? "",
    authorFilter: state?.authorFilter ?? ""
  };
}

export function viewStateFromValues(
  mode: StatsMode,
  exclude: string,
  dateRange: string,
  authorFilter: string
): GitStatsState {
  return {
    mode: mode === MODE_DETAILED ? MODE_DETAILED : MODE_FAST_SUMMARY,
    exclude: normalizeExcludeText(exclude),
    dateRange: dateRange.trim(),
    authorFilter: authorFilter.trim()
  };
}
