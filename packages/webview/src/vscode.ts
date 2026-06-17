import type { BranchInfo, GitMetricsState } from "@git-metrics/shared/model";

export interface VsCodeApi {
  getState(): Partial<GitMetricsState> | undefined;
  setState(state: GitMetricsState): void;
  postMessage(message: unknown): void;
}

declare global {
  interface Window {
    __INITIAL_STATE__?: Partial<GitMetricsState>;
    __INITIAL_BRANCH_INFO__?: BranchInfo;
  }

  function acquireVsCodeApi(): VsCodeApi;
}

let api: VsCodeApi | undefined;

export function getVsCodeApi(): VsCodeApi {
  api ??= acquireVsCodeApi();
  return api;
}
