import { MODE_DETAILED, type StatsMode, type StatsTableRow } from "@git-metrics/shared/model";
import type { Column, SortKey, SortState, SummaryTotals } from "./types";

const numberFormatter = new Intl.NumberFormat();

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

export function columnsForMode(mode: StatsMode): Column[] {
  const columns: Column[] = [{ key: "author", title: "Author", numeric: false }];
  columns.push(
    { key: "addedLines", title: "Lines Added", numeric: true },
    { key: "deletedLines", title: "Lines Deleted", numeric: true },
    { key: "modifiedFileCount", title: "Modified Files", numeric: true }
  );
  if (mode === MODE_DETAILED) {
    columns.push({ key: "commitCount", title: "Commits", numeric: true });
  }
  return columns;
}

export function defaultSortForMode(mode: StatsMode): SortState {
  return mode === MODE_DETAILED ? { key: "commitCount", direction: "desc" } : { key: "addedLines", direction: "desc" };
}

export function filterRows(rows: StatsTableRow[], authorFilter: string): StatsTableRow[] {
  const selectedAuthors = authorFilterTokens(authorFilter);
  if (selectedAuthors.length === 0) {
    return rows.slice();
  }
  return rows.filter((row) =>
    selectedAuthors.some((author) => row.author.localeCompare(author, undefined, { sensitivity: "accent" }) === 0)
  );
}

export function sortRows(rows: StatsTableRow[], sortState: SortState): StatsTableRow[] {
  const direction = sortState.direction === "asc" ? 1 : -1;
  return rows.slice().sort((left, right) => {
    const leftValue = valueForColumn(left, sortState.key);
    const rightValue = valueForColumn(right, sortState.key);
    if (typeof leftValue === "number" && typeof rightValue === "number") {
      return (leftValue - rightValue) * direction || left.author.localeCompare(right.author);
    }
    return leftValue.toString().localeCompare(rightValue.toString()) * direction;
  });
}

export function valueForColumn(row: StatsTableRow, key: SortKey): string | number {
  if (key === "commitCount") {
    return Number(row.commitCount || 0);
  }
  if (key === "addedLines" || key === "deletedLines" || key === "modifiedFileCount") {
    return Number(row[key] || 0);
  }
  return row.author || "";
}

export function summaryTotalsForRows(rows: StatsTableRow[]): SummaryTotals {
  return {
    authors: rows.length,
    commits: sumRows(rows, "commitCount"),
    added: sumRows(rows, "addedLines"),
    deleted: sumRows(rows, "deletedLines"),
    files: sumRows(rows, "modifiedFileCount")
  };
}

function sumRows(rows: StatsTableRow[], key: keyof StatsTableRow): number {
  return rows.reduce((total, row) => total + Number(row[key] || 0), 0);
}

function authorFilterTokens(authorFilter: string): string[] {
  const seen = new Set<string>();
  const tokens: string[] = [];

  for (const token of authorFilter.split(/\||\r?\n/)) {
    const normalizedToken = token.trim();
    const normalizedKey = normalizedToken.toLocaleLowerCase();
    if (!normalizedToken || seen.has(normalizedKey)) {
      continue;
    }
    seen.add(normalizedKey);
    tokens.push(normalizedToken);
  }

  return tokens;
}
