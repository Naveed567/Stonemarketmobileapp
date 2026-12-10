/* eslint-disable */
// @generated — synced from the web repo (pakages/reports/csv.ts) — do not edit.
// Change the file in the web repo, then run `npm run shared:sync`. Drift check: `npm run shared:check`.

/**
 * Reports (Chunk 8) — CSV writer, PURE. RFC 4180 (comma, CRLF, fields with
 * a comma / quote / line break / edge space quoted, quotes doubled), a UTF-8
 * BOM so Excel reads Urdu names and "–" correctly, and a formula-injection
 * guard: a text cell starting with = + - @ (or a tab / CR) gets a leading
 * apostrophe so a spreadsheet shows it as text instead of running it.
 * Numbers are written as numbers (a negative number is not "a formula").
 * `csvRow` is the stream-friendly unit: the API writes one row at a time.
 * Tested in reports.test.ts.
 */

export const CSV_BOM = "﻿";
export const CSV_EOL = "\r\n";

const FORMULA_START = /^[=+\-@\t\r]/;
const NEEDS_QUOTES = /[",\r\n]|^\s|\s$/;

/** One cell as CSV text. Dates → ISO; booleans → yes / no; null → empty. */
export const csvCell = (v: unknown): string => {
  if (v === null || v === undefined) return "";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "";
  if (typeof v === "boolean") return v ? "yes" : "no";
  let s = v instanceof Date ? (Number.isNaN(v.getTime()) ? "" : v.toISOString()) : Array.isArray(v) ? v.join("; ") : String(v);
  if (FORMULA_START.test(s)) s = `'${s}`;
  return NEEDS_QUOTES.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** One record → one CSV line (with the line break). */
export const csvRow = (cells: readonly unknown[]): string => cells.map(csvCell).join(",") + CSV_EOL;

export interface CsvColumn<T> {
  label: string;
  value: (row: T) => unknown;
}

/** Header line of a column set. */
export const csvHeader = <T>(columns: readonly CsvColumn<T>[]): string => csvRow(columns.map((c) => c.label));

/** Cells of one row for a column set. */
export const csvLine = <T>(columns: readonly CsvColumn<T>[], row: T): string => csvRow(columns.map((c) => c.value(row)));

/**
 * The whole document at once (tests, small exports): BOM, the optional
 * summary line (one cell), a blank line, the header, the rows.
 */
export const csvDocument = <T>(columns: readonly CsvColumn<T>[], rows: readonly T[], summary?: string): string => {
  let out = CSV_BOM;
  if (summary) out += csvRow([summary]) + CSV_EOL;
  out += csvHeader(columns);
  for (const r of rows) out += csvLine(columns, r);
  return out;
};

/** Safe file name: stonemarket-leads-2026-11-11_2026-12-10.csv */
export const csvFileName = (report: string, from: string, to: string): string =>
  `stonemarket-${report.replace(/[^a-z0-9-]/gi, "")}-${from}_${to}.csv`;
