import type { TableSnapshot } from "./model";

export function snapshotToTsv(snapshot: TableSnapshot): string {
  return [snapshot.headers, ...snapshot.rows]
    .map((row) =>
      row
        .map((value) =>
          value
            .toString()
            .replace(/\t/g, " ")
            .replace(/[\r\n]/g, " ")
        )
        .join("\t")
    )
    .join("\n");
}

export function snapshotToCsv(snapshot: TableSnapshot): string {
  return [snapshot.headers, ...snapshot.rows]
    .map((row) => row.map((value) => csvEscape(value.toString())).join(","))
    .join("\n");
}

export function csvEscape(value: string): string {
  const normalized = value.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const escaped = normalized.replace(/"/g, '""');
  return /[",\n]/.test(escaped) ? `"${escaped}"` : escaped;
}
