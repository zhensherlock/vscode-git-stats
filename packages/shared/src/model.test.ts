import { describe, expect, it } from "vitest";
import {
  MODE_DETAILED,
  MODE_FAST_SUMMARY,
  normalizeExcludeText,
  normalizeStatsMode,
  parseExcludePaths,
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
});
