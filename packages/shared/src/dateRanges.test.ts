import { describe, expect, it } from "vitest";
import {
  formatDateInput,
  formatDateRange,
  formatGitDateTime,
  lastSevenDaysDateRange,
  parseDateInput,
  parseDateRange,
  thisMonthDateRange,
  thisWeekDateTimeRange
} from "./dateRanges";

function date(year: number, month: number, day: number, hour = 0, minute = 0, second = 0, millisecond = 0): Date {
  return new Date(year, month - 1, day, hour, minute, second, millisecond);
}

describe("dateRanges", () => {
  it("parses and formats inclusive date ranges", () => {
    const range = parseDateRange("2026-06-01 to 2026-06-09");

    expect(range).toBeDefined();
    expect(formatDateRange(range!)).toBe("2026-06-01 - 2026-06-09");
    expect(range!.start.getHours()).toBe(0);
    expect(range!.start.getMinutes()).toBe(0);
    expect(range!.end.getHours()).toBe(23);
    expect(range!.end.getMinutes()).toBe(59);
    expect(range!.end.getSeconds()).toBe(59);
    expect(range!.end.getMilliseconds()).toBe(999);
  });

  it("orders reversed date ranges", () => {
    expect(formatDateRange(parseDateRange("2026-06-09 - 2026-06-01")!)).toBe("2026-06-01 - 2026-06-09");
  });

  it("rejects invalid date input", () => {
    expect(parseDateInput("2026-02-29")).toBeUndefined();
    expect(parseDateRange("2026-06-01 - nope")).toBeUndefined();
  });

  it("matches IntelliJ-style presets", () => {
    const today = date(2026, 6, 14, 12, 30, 45);

    expect(formatDateRange(thisWeekDateTimeRange(today))).toBe("2026-06-08 - 2026-06-14");
    expect(formatDateRange(lastSevenDaysDateRange(today))).toBe("2026-06-08 - 2026-06-14");
    expect(formatDateRange(thisMonthDateRange(today))).toBe("2026-06-01 - 2026-06-30");
  });

  it("formats git date times", () => {
    const value = date(2026, 1, 2, 3, 4, 5);

    expect(formatDateInput(value)).toBe("2026-01-02");
    expect(formatGitDateTime(value)).toBe("2026-01-02 03:04:05");
  });
});
