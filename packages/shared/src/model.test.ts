import { describe, expect, it } from "vitest";
import {
  BRANCH_SCOPE_ALL_LOCAL,
  BRANCH_SCOPE_CURRENT,
  BRANCH_SCOPE_CUSTOM,
  BRANCH_SCOPE_HEAD,
  BRANCH_SCOPE_SELECTED,
  MODE_DETAILED,
  MODE_FAST_SUMMARY,
  branchRef,
  customRevisionRange,
  normalizeBranchScope,
  normalizeExcludeText,
  normalizePathFilterText,
  normalizeStatsMode,
  parseExcludePaths,
  parsePathFilterPaths,
  selectedBranchesFromRefs,
  statsModeLabel
} from "./model";

describe("model", () => {
  it("normalizes current and legacy mode values", () => {
    expect(normalizeStatsMode("detailed")).toBe(MODE_DETAILED);
    expect(normalizeStatsMode("Advanced")).toBe(MODE_DETAILED);
    expect(normalizeStatsMode("fast_summary")).toBe(MODE_FAST_SUMMARY);
    expect(normalizeStatsMode("Fast Summary")).toBe(MODE_FAST_SUMMARY);
    expect(normalizeStatsMode("Top-speed")).toBe(MODE_FAST_SUMMARY);
    expect(normalizeStatsMode("unknown")).toBe(MODE_FAST_SUMMARY);
    expect(normalizeStatsMode(undefined)).toBe(MODE_FAST_SUMMARY);
  });

  it("returns labels for modes", () => {
    expect(statsModeLabel(MODE_DETAILED)).toBe("Detailed");
    expect(statsModeLabel(MODE_FAST_SUMMARY)).toBe("Fast Summary");
  });

  it("normalizes exclude paths", () => {
    expect(parseExcludePaths(" src\\foo ; dist, \n dist\nbuild\\out ")).toEqual(["src/foo", "dist", "build/out"]);
    expect(normalizeExcludeText(" src\\foo ; dist, \n dist\nbuild\\out ")).toBe("src/foo\ndist\nbuild/out");
    expect(normalizeExcludeText(null)).toBe("");
  });

  it("normalizes include path filters and rejects unsafe pathspecs", () => {
    expect(
      parsePathFilterPaths(`
        src
        ./docs
        docs//guide
        ../outside
        src/../outside
        /tmp/project
        C:\\temp\\project
        C:temp\\project
        :(exclude)src
        :!docs
        .
      `)
    ).toEqual(["src", "docs", "docs/guide", "."]);
    expect(normalizePathFilterText(" src\\foo \n src\\foo \n docs ")).toBe("src/foo\ndocs");
  });

  it("normalizes branch scopes and revision ranges", () => {
    expect(normalizeBranchScope({ type: BRANCH_SCOPE_HEAD })).toEqual({ type: BRANCH_SCOPE_HEAD });
    expect(normalizeBranchScope({ type: BRANCH_SCOPE_ALL_LOCAL })).toEqual({ type: BRANCH_SCOPE_ALL_LOCAL });
    expect(customRevisionRange(" main..feature/login ")).toEqual({
      type: BRANCH_SCOPE_CUSTOM,
      revisionRange: "main..feature/login"
    });
    expect(customRevisionRange("--all")).toBeUndefined();
    expect(customRevisionRange("main feature")).toBeUndefined();
    expect(customRevisionRange("main\nfeature")).toBeUndefined();
    expect(normalizeBranchScope({ type: BRANCH_SCOPE_CUSTOM, revisionRange: "--all" })).toEqual({
      type: BRANCH_SCOPE_CURRENT
    });

    const selectedScope = selectedBranchesFromRefs([branchRef("main", "local"), branchRef("origin/main", "remote")]);
    expect(selectedScope).toEqual({
      type: BRANCH_SCOPE_SELECTED,
      branches: [
        { branchName: "main", refName: "refs/heads/main" },
        { branchName: "origin/main", refName: "refs/remotes/origin/main" }
      ]
    });
  });
});
