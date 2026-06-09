import { describe, expect, it } from "vitest";
import { csvEscape, snapshotToCsv, snapshotToTsv } from "./tableText";

describe("tableText", () => {
  it("formats TSV and removes embedded tab/newline separators", () => {
    expect(
      snapshotToTsv({
        headers: ["Author", "Added"],
        rows: [
          ["Ada\tLovelace", 12],
          ["Grace\nHopper", 34]
        ]
      })
    ).toBe("Author\tAdded\nAda Lovelace\t12\nGrace Hopper\t34");
  });

  it("formats CSV with escaped commas, quotes, and newlines", () => {
    expect(csvEscape('Ada, "Countess"\nLovelace')).toBe('"Ada, ""Countess""\nLovelace"');
    expect(
      snapshotToCsv({
        headers: ["Author", "Note"],
        rows: [["Ada, Lovelace", 'said "hello"']]
      })
    ).toBe('Author,Note\n"Ada, Lovelace","said ""hello"""');
  });
});
