import { text } from "./cell.ts";
import type { Cell } from "./cell.ts";
import type { Row } from "./helpers.ts";

export type Records = { records: Row[]; missing: string[]; header: string[] };

// A header row plus data rows as records keyed by trimmed header text. Fully
// blank rows are skipped. When a required column is missing there are no
// records. A header that appears twice takes its value from the last column.
export function rowsToRecords(rows: Cell[][], required: readonly string[]): Records {
  const header = (rows[0] ?? []).map(text);
  const missing = required.filter((name) => !header.includes(name));
  if (missing.length > 0) return { records: [], missing, header };

  const columns = new Map<string, number>();
  header.forEach((name, index) => {
    if (name) columns.set(name, index);
  });
  const records: Row[] = [];
  for (const row of rows.slice(1)) {
    if (row.every((cell) => text(cell) === "")) continue;
    const record: Row = Object.create(null);
    for (const [name, index] of columns) record[name] = index < row.length ? row[index] : null;
    records.push(record);
  }
  return { records, missing: [], header };
}
