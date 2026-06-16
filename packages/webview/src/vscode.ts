import type { BranchInfo, GitStatsState } from "@git-stats/shared/model";

export interface VsCodeApi {
  getState(): Partial<GitStatsState> | undefined;
  setState(state: GitStatsState): void;
  postMessage(message: unknown): void;
}

declare global {
  interface Window {
    __INITIAL_STATE__?: Partial<GitStatsState>;
    __INITIAL_BRANCH_INFO__?: BranchInfo;
  }

  function acquireVsCodeApi(): VsCodeApi;
}

let api: VsCodeApi | undefined;

export function getVsCodeApi(): VsCodeApi {
  api ??= acquireVsCodeApi();
  return api;
}
