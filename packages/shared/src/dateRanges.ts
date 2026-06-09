export interface DateRange {
  start: Date;
  end: Date;
}

const datePattern = /^(\d{4})-(\d{2})-(\d{2})$/;
const dateRangePattern = /^(\d{4}-\d{2}-\d{2})\s*(?:-|~|to|至)\s*(\d{4}-\d{2}-\d{2})$/i;

export function formatDateInput(value: Date): string {
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

export function formatDateRange(value: DateRange): string {
  return `${formatDateInput(value.start)} - ${formatDateInput(value.end)}`;
}

export function parseDateRange(value: string): DateRange | undefined {
  const match = dateRangePattern.exec(value.trim());
  if (!match) {
    return undefined;
  }

  const start = parseDateInput(match[1]);
  const end = parseDateInput(match[2]);
  if (!start || !end) {
    return undefined;
  }

  return orderedRange(startOfDay(start), endOfDay(end));
}

export function orderedRange(startDate: Date, endDate: Date): DateRange {
  if (startDate.getTime() > endDate.getTime()) {
    return {
      start: startOfDay(endDate),
      end: endOfDay(startDate)
    };
  }

  return {
    start: startDate,
    end: endDate
  };
}

export function startOfDay(date: Date): Date {
  const value = new Date(date);
  value.setHours(0, 0, 0, 0);
  return value;
}

export function endOfDay(date: Date): Date {
  const value = new Date(date);
  value.setHours(23, 59, 59, 999);
  return value;
}

export function thisWeekDateTimeRange(today = new Date()): DateRange {
  const day = today.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const start = new Date(today);
  start.setDate(today.getDate() + mondayOffset);

  const end = new Date(start);
  end.setDate(start.getDate() + 6);

  return {
    start: startOfDay(start),
    end: endOfDay(end)
  };
}

export function lastSevenDaysDateRange(today = new Date()): DateRange {
  const start = new Date(today);
  start.setDate(today.getDate() - 6);

  return {
    start: startOfDay(start),
    end: endOfDay(today)
  };
}

export function thisMonthDateRange(today = new Date()): DateRange {
  const start = new Date(today.getFullYear(), today.getMonth(), 1);
  const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);

  return {
    start: startOfDay(start),
    end: endOfDay(end)
  };
}

export function formatGitDateTime(value: Date): string {
  return `${formatDateInput(value)} ${pad(value.getHours())}:${pad(value.getMinutes())}:${pad(value.getSeconds())}`;
}

export function parseDateInput(value: string): Date | undefined {
  const match = datePattern.exec(value);
  if (!match) {
    return undefined;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);

  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return undefined;
  }

  return date;
}

function pad(value: number): string {
  return value.toString().padStart(2, "0");
}
