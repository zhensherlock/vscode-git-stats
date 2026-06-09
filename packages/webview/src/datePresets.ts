import {
  formatDateRange,
  lastSevenDaysDateRange,
  parseDateRange,
  thisMonthDateRange,
  thisWeekDateTimeRange,
  type DateRange
} from "@git-stats/shared/date-ranges";
import type { DatePreset } from "./types";

export { formatDateRange, parseDateRange };

export function rangeForPreset(preset: DatePreset): DateRange {
  if (preset === "lastSevenDays") {
    return lastSevenDaysDateRange();
  }
  if (preset === "thisMonth") {
    return thisMonthDateRange();
  }
  return thisWeekDateTimeRange();
}
