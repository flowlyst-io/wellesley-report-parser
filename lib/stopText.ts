import type { DuplicateCode, MissingColumns, StopResult } from "./conversion/convert.ts";
import { reportLabel } from "./reportFiles.ts";
import type { ReportKind } from "./conversion/detect.ts";

export type StopText = {
  title: string;
  sentence: string;
  columns: string[];
  rows: string[][];
  // Column positions shown in a monospace face (codes).
  monospace: number[];
  // Duplicate account codes get board D's own subtitle.
  subtitle: string;
};

const SEND = "Send this list to flowlyst.";
const NO_FILES = "No files were made.";
const FILE_LABEL: Record<string, string> = {
  "budget-data.csv": "Budget data",
  "budget-tracker.csv": "Budget tracker",
  "purchase-orders.csv": "Purchase orders",
};

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export function describeStop(stop: StopResult): StopText {
  switch (stop.kind) {
    case "duplicate-codes": {
      const found = stop.detail as DuplicateCode[];
      const repeated = found.some((entry) => entry.times > 2);
      return {
        title: `${found.length} ${plural(found.length, "account code appears", "account codes appear")} ${repeated ? "more than once" : "twice"}`,
        sentence: `Each account code may appear only once in budget data and in budget tracker. ${SEND}`,
        columns: ["Account code", "File", "Times"],
        rows: found.map((entry) => [entry.code, FILE_LABEL[entry.file] ?? entry.file, String(entry.times)]),
        monospace: [0],
        subtitle: "Budget Tracker would reject the files, so none were made.",
      };
    }
    case "missing-columns": {
      const found = stop.detail as MissingColumns[];
      const named = found
        .map((entry) => `${reportLabel(entry.report)} (${entry.fileName}) doesn't have: ${entry.missing.join(", ")}.`)
        .join(" ");
      return {
        title: found.length === 1 ? "A report is missing columns" : `${found.length} reports are missing columns`,
        sentence: `${named} Check that ${plural(found.length, "it is the right report", "they are the right reports")}, exported with every column. ${SEND}`,
        columns: ["Report", "Missing columns", "Columns it has"],
        rows: found.map((entry) => [reportLabel(entry.report), entry.missing.join(", "), entry.present.join(", ")]),
        monospace: [],
        subtitle: NO_FILES,
      };
    }
    case "org-conflict": {
      const { orgs } = stop.detail as { orgs: { org: string; combinations: string[][] }[] };
      return {
        title: `${orgs.length} ${plural(orgs.length, "org has", "orgs have")} different account segments in the Account Inquiry`,
        sentence: `Each org must have one set of account segments. ${SEND}`,
        columns: ["Org", "Segment combinations"],
        rows: orgs.map((entry) => [entry.org, entry.combinations.map((combination) => combination.join("-")).join("\n")]),
        monospace: [0, 1],
        subtitle: NO_FILES,
      };
    }
    case "inquiry-duplicate-key": {
      const { keys } = stop.detail as { keys: { org: string; object: string; project: string }[] };
      return {
        title: `${keys.length} ${plural(keys.length, "account appears", "accounts appear")} twice in the Account Inquiry`,
        sentence: `Each org, object and project may appear only once there. ${SEND}`,
        columns: ["Org", "Object", "Project"],
        rows: keys.map((key) => [key.org, key.object, key.project]),
        monospace: [0, 1, 2],
        subtitle: NO_FILES,
      };
    }
    case "school-po-unknown-org": {
      const found = stop.detail as { org: string; po: string }[];
      return {
        title: `${found.length} school ${plural(found.length, "purchase order has", "purchase orders have")} an org the Account Inquiry doesn't have`,
        sentence: `Shown: the first purchase order for each such org. ${SEND}`,
        columns: ["Org", "PO number"],
        rows: found.map((entry) => [entry.org, entry.po]),
        monospace: [0, 1],
        subtitle: NO_FILES,
      };
    }
    case "bad-po-date": {
      const { po, value } = stop.detail as { po: string; value: string };
      return {
        title: "A purchase-order line has no date we can read",
        sentence: `Check the PO Date in the Open Purchase Orders report. ${SEND}`,
        columns: ["PO number", "Value"],
        rows: [[po, value === "" ? "(blank)" : value]],
        monospace: [0],
        subtitle: NO_FILES,
      };
    }
    case "bad-number": {
      const { report, column, value } = stop.detail as { report: ReportKind; column: string; value: string };
      return {
        title: "A money column holds text that isn't a number",
        sentence: `Check that column in the report. ${SEND}`,
        columns: ["Report", "Column", "Value"],
        rows: [[reportLabel(report), column, value]],
        monospace: [],
        subtitle: NO_FILES,
      };
    }
  }
}

// The table as tab-separated text, header first, for pasting into an email or a sheet.
export function stopAsTsv(text: StopText): string {
  return [text.columns, ...text.rows].map((row) => row.map((cell) => cell.replace(/\s*\n\s*/g, " | ").replace(/\t/g, " ")).join("\t")).join("\n");
}
