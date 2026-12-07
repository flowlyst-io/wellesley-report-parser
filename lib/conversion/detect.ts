import { pyStrip } from "./cell.ts";
import { BUDGET_REPORT_COLUMNS, INQUIRY_COLUMNS, PO_REPORT_COLUMNS } from "./constants.ts";

export type ReportKind = "inquiry" | "ytd" | "po";

const REQUIRED: Record<ReportKind, readonly string[]> = {
  inquiry: INQUIRY_COLUMNS,
  ytd: BUDGET_REPORT_COLUMNS,
  po: PO_REPORT_COLUMNS,
};

// A report is the one whose required columns are all in the header. The three
// lists are not subsets of each other, so a header that matches none or more
// than one is one we cannot tell (null).
export function detectReport(header: readonly string[]): ReportKind | null {
  const names = new Set(header.map(pyStrip));
  const matches = (Object.keys(REQUIRED) as ReportKind[]).filter((kind) =>
    REQUIRED[kind].every((name) => names.has(name)),
  );
  return matches.length === 1 ? matches[0] : null;
}
