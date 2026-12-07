import { text } from "./cell.ts";
import {
  ELEMENT_LENGTH,
  INQUIRY_VALUE_COLUMNS,
  MIDDLE_ELEMENTS,
  NO_CODE,
  ORG_SEGMENT_COLUMNS,
  SCHOOL_PO_PREFIX,
} from "./constants.ts";
import { add, formatMoney, isZero, ZERO } from "./decimal.ts";
import type { Dec } from "./decimal.ts";
import type { ReportKind } from "./detect.ts";
import {
  accountKey,
  buildAccountCode,
  ConversionStop,
  formatPoDate,
  isCapitalProject,
  keyParts,
  ltdMatch,
  normalizeRollup,
  pad,
  poLedgerRows,
  poPaid,
  toDecimal,
} from "./helpers.ts";
import type { Row } from "./helpers.ts";

export type OutputFile = {
  name: string;
  header: string[];
  rows: string[][];
  // Totals straight from the source figures, before rounding to cents.
  sourceSums: Record<string, Dec>;
  po?: PoStats;
};

export type PoStats = {
  lines: number;
  linesWritten: number;
  rowB: number;
  fullyOpen: number;
  noRollupByFund: Record<string, number>;
};

export type Checks = { skippedRows: Record<string, number> };

export type OrgMap = Map<string, string[]>;
export type RollupMap = Map<string, string>;
export type InquiryIndex = Map<string, Row>;

export type Fy27 = {
  key: string;
  description: string;
  // The YTD report's ROLLUP text as it came, unpadded.
  rollup: string;
  budget: Dec;
  actual: Dec;
  encumbrance: Dec;
  source: "ytd" | "capital";
  fund: string;
  ytdBudget: Dec;
  ytdActual: Dec;
  ytdEncumbrance: Dec;
  inquiryRow: Row | undefined;
};

export const BUDGET_DATA_FILE = "budget-data.csv";
export const BUDGET_TRACKER_FILE = "budget-tracker.csv";
export const PURCHASE_ORDERS_FILE = "purchase-orders.csv";

// A money cell, with the report and column named when it is not a number.
function money(report: ReportKind, row: Row, column: string): Dec {
  try {
    return toDecimal(row[column] ?? null);
  } catch (error) {
    if (error instanceof ConversionStop && error.kind === "bad-number") {
      const { value } = error.detail as { value: string };
      throw new ConversionStop("bad-number", { report, column, value });
    }
    throw error;
  }
}

const sumColumns = <T extends string>(names: readonly T[]) =>
  Object.fromEntries(names.map((name) => [name, ZERO])) as Record<T, Dec>;

export function splitBudgetRowsByType(budgetRows: Row[]): {
  expenseRows: Row[];
  droppedTypes: Record<string, number>;
} {
  const expenseRows = budgetRows.filter((row) => text(row["TYPE"]) === "E");
  const droppedTypes: Record<string, number> = {};
  for (const row of budgetRows) {
    const type = text(row["TYPE"]);
    if (type !== "E") droppedTypes[type] = (droppedTypes[type] ?? 0) + 1;
  }
  return { expenseRows, droppedTypes };
}

// Runs over every inquiry row, not only expense rows.
export function buildOrgMap(inquiryRows: Row[]): OrgMap {
  const combinations = new Map<string, Map<string, string[]>>();
  for (const row of inquiryRows) {
    const org = pad(row["ORG"], ELEMENT_LENGTH["Org"]);
    const middle = ORG_SEGMENT_COLUMNS.map((column, i) => pad(row[column], MIDDLE_ELEMENTS[i][1]));
    const found = combinations.get(org) ?? new Map<string, string[]>();
    found.set(middle.join("\u0000"), middle);
    combinations.set(org, found);
  }
  const conflicts = [...combinations].filter(([, found]) => found.size > 1);
  if (conflicts.length > 0) {
    throw new ConversionStop("org-conflict", {
      orgs: conflicts.map(([org, found]) => ({
        org,
        combinations: [...found].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, middle]) => middle),
      })),
    });
  }
  return new Map([...combinations].map(([org, found]) => [org, [...found.values()][0]]));
}

// The last value wins when a key repeats; the conflicts are returned for tests only.
export function buildRollupMap(budgetExpenseRows: Row[]): {
  rollups: RollupMap;
  conflicts: Array<[string, string, string]>;
} {
  const rollups: RollupMap = new Map();
  const conflicts: Array<[string, string, string]> = [];
  for (const row of budgetExpenseRows) {
    const key = accountKey(row["ORG"], row["OBJECT"], row["PROJECT"]);
    const rollup = pad(normalizeRollup(row["ROLLUP"]), ELEMENT_LENGTH["Rollup"]);
    const earlier = rollups.get(key);
    if (earlier !== undefined && earlier !== rollup) conflicts.push([key, earlier, rollup]);
    rollups.set(key, rollup);
  }
  return { rollups, conflicts };
}

export function buildInquiryIndex(inquiryRows: Row[]): InquiryIndex {
  const index: InquiryIndex = new Map();
  const duplicates = new Set<string>();
  for (const row of inquiryRows) {
    if (text(row["TYPE"]) !== "E") continue;
    const key = accountKey(row["ORG"], row["OBJECT"], row["PROJECT"]);
    if (index.has(key)) duplicates.add(key);
    index.set(key, row);
  }
  if (duplicates.size > 0) {
    throw new ConversionStop("inquiry-duplicate-key", { keys: [...duplicates].map(keyParts) });
  }
  return index;
}

// The YTD figures, or the inquiry's current-year figures for a capital
// project, where the YTD report shows life-to-date ones.
export function resolveFy27(
  budgetExpenseRows: Row[],
  inquiryIndex: InquiryIndex,
  orgMap: OrgMap,
): { records: Fy27[]; literalOnly: Fy27[] } {
  const records: Fy27[] = [];
  const literalOnly: Fy27[] = [];
  for (const row of budgetExpenseRows) {
    const key = accountKey(row["ORG"], row["OBJECT"], row["PROJECT"]);
    const inquiry = inquiryIndex.get(key);
    const fund = orgMap.get(keyParts(key).org)?.[0] ?? "";
    const ytdBudget = money("ytd", row, "REVISED BUDGET");
    const ytdActual = money("ytd", row, "YTD ACTUAL");
    const ytdEncumbrance = money("ytd", row, "ENCUMBRANCE/REQ");
    const record: Fy27 = {
      key,
      description: text(row["ACCOUNT DESCRIPTION"]),
      rollup: text(row["ROLLUP"]),
      budget: ytdBudget,
      actual: ytdActual,
      encumbrance: ytdEncumbrance,
      source: "ytd",
      fund,
      ytdBudget,
      ytdActual,
      ytdEncumbrance,
      inquiryRow: inquiry,
    };
    if (inquiry !== undefined) {
      const capital = withInquiryContext(() => isCapitalProject(fund, ytdBudget, ytdActual, inquiry));
      if (capital) {
        record.budget = money("inquiry", inquiry, "CY_REVISED_BUD");
        record.actual = money("inquiry", inquiry, "CY_MEMO_BAL");
        record.encumbrance = add(money("inquiry", inquiry, "CY_ENCUMB"), money("inquiry", inquiry, "CY_REQ"));
        record.source = "capital";
      } else if (withInquiryContext(() => ltdMatch(ytdBudget, ytdActual, inquiry, true))) {
        literalOnly.push(record);
      }
    }
    records.push(record);
  }
  return { records, literalOnly };
}

// The capital rule reads four inquiry columns together, so a bad value names the group.
function withInquiryContext<T>(run: () => T): T {
  try {
    return run();
  } catch (error) {
    if (error instanceof ConversionStop && error.kind === "bad-number") {
      const { value } = error.detail as { value: string };
      throw new ConversionStop("bad-number", {
        report: "inquiry",
        column: "LTD_REVISED_BUD, LTD_ACTUALS, CY_REVISED_BUD or CY_MEMO_BAL",
        value,
      });
    }
    throw error;
  }
}

function skip(checks: Checks, file: string): void {
  checks.skippedRows[file] = (checks.skippedRows[file] ?? 0) + 1;
}

// FY-1 is the inquiry's last-year figures. FY is the account's Fy27 record,
// with expense and encumbrance in one figure; an account not in the YTD report
// takes the inquiry's current-year figures.
export function buildBudgetData(
  inquiryIndex: InquiryIndex,
  fy27Records: Fy27[],
  orgMap: OrgMap,
  rollups: RollupMap,
  checks: Checks,
): OutputFile {
  const columns = ["FY-1 Budget", "FY-1 Actual", "FY Budget", "FY Actual"] as const;
  const output: OutputFile = {
    name: BUDGET_DATA_FILE,
    header: ["Account Code", "Description", ...columns],
    rows: [],
    sourceSums: sumColumns(columns),
  };
  const fy27ByKey = new Map(fy27Records.map((record) => [record.key, record]));
  for (const [key, row] of inquiryIndex) {
    const record = fy27ByKey.get(key);
    // Keep expense accounts in the YTD report, or with any FY26/FY27 figure in the inquiry.
    if (record === undefined && INQUIRY_VALUE_COLUMNS.every((column) => isZero(money("inquiry", row, column)))) {
      continue;
    }
    const org = keyParts(key).org;
    const middle = orgMap.get(org);
    if (middle === undefined) {
      skip(checks, output.name);
      continue;
    }
    let fyBudget: Dec;
    let fyActual: Dec;
    if (record !== undefined) {
      fyBudget = record.budget;
      fyActual = add(record.actual, record.encumbrance);
    } else {
      fyBudget = money("inquiry", row, "CY_REVISED_BUD");
      fyActual = add(
        add(money("inquiry", row, "CY_MEMO_BAL"), money("inquiry", row, "CY_ENCUMB")),
        money("inquiry", row, "CY_REQ"),
      );
    }
    const code = buildAccountCode(org, middle, row["OBJECT"], row["PROJECT"], rollups.get(key) ?? "");
    // ACCT DESCRIPTION is the account's own name; DESC is the org's, used only when that is blank.
    const description = text(row["ACCT DESCRIPTION"]) || text(row["DESC"]);
    const values: Record<(typeof columns)[number], Dec> = {
      "FY-1 Budget": money("inquiry", row, "LY_REVISED_BUD"),
      "FY-1 Actual": add(money("inquiry", row, "LY_MEMO_BAL"), money("inquiry", row, "LY_ENCUMB")),
      "FY Budget": fyBudget,
      "FY Actual": fyActual,
    };
    for (const column of columns) output.sourceSums[column] = add(output.sourceSums[column], values[column]);
    output.rows.push([code, description, ...columns.map((column) => formatMoney(values[column]))]);
  }
  return output;
}

// One row per YTD expense row, duplicates included.
export function buildBudgetTracker(fy27Records: Fy27[], orgMap: OrgMap, checks: Checks): OutputFile {
  const columns = ["Budget", "Actual", "Encumbrance"] as const;
  const output: OutputFile = {
    name: BUDGET_TRACKER_FILE,
    header: ["Account Code", "Description", ...columns],
    rows: [],
    sourceSums: sumColumns(columns),
  };
  for (const record of fy27Records) {
    output.sourceSums["Budget"] = add(output.sourceSums["Budget"], record.budget);
    output.sourceSums["Actual"] = add(output.sourceSums["Actual"], record.actual);
    output.sourceSums["Encumbrance"] = add(output.sourceSums["Encumbrance"], record.encumbrance);
    const { org, object, project } = keyParts(record.key);
    const middle = orgMap.get(org);
    if (middle === undefined) {
      skip(checks, output.name);
      continue;
    }
    output.rows.push([
      buildAccountCode(org, middle, object, project, record.rollup),
      record.description,
      formatMoney(record.budget),
      formatMoney(record.actual),
      formatMoney(record.encumbrance),
    ]);
  }
  return output;
}

// Two ledger rows per partly paid PO line, one when nothing is paid. A line
// whose org is not in the inquiry is dropped (the export is town-wide), unless
// it is a school PO, which stops the run once the whole report has been read.
export function buildPurchaseOrders(
  poRows: Row[],
  orgMap: OrgMap,
  rollups: RollupMap,
  checks: Checks,
): OutputFile {
  const columns = ["Expense", "Encumbrance"] as const;
  const stats: PoStats = { lines: 0, linesWritten: 0, rowB: 0, fullyOpen: 0, noRollupByFund: {} };
  const output: OutputFile = {
    name: PURCHASE_ORDERS_FILE,
    header: [
      "Account Code",
      "Description",
      "PO Date",
      "Expense",
      "Encumbrance",
      "PO Number",
      "Vendor",
      "Item Description",
    ],
    rows: [],
    sourceSums: sumColumns(columns),
    po: stats,
  };
  const unknownSchoolOrgs = new Map<string, string>();
  for (const row of poRows) {
    const org = pad(row["Org Code"], ELEMENT_LENGTH["Org"]);
    const middle = orgMap.get(org);
    if (middle === undefined) {
      const po = text(row["PO #"]);
      if (po.startsWith(SCHOOL_PO_PREFIX) && !unknownSchoolOrgs.has(org)) unknownSchoolOrgs.set(org, po);
      skip(checks, output.name);
      continue;
    }
    const ordered = money("po", row, "Ordered Amount");
    const openAmount = money("po", row, "Open Amount");
    stats.lines += 1;
    output.sourceSums["Expense"] = add(output.sourceSums["Expense"], poPaid(ordered, openAmount));
    output.sourceSums["Encumbrance"] = add(output.sourceSums["Encumbrance"], openAmount);
    const key = accountKey(org, row["Object Code"], row["Project Code"]);
    const rollup = rollups.get(key) ?? "";
    const code = buildAccountCode(org, middle, row["Object Code"], row["Project Code"], rollup);
    const fund = middle[0];
    stats.linesWritten += 1;
    if (pad(normalizeRollup(rollup), ELEMENT_LENGTH["Rollup"]) === NO_CODE) {
      stats.noRollupByFund[fund] = (stats.noRollupByFund[fund] ?? 0) + 1;
    }
    const ledger = poLedgerRows(ordered, openAmount);
    if (ledger.length === 1) stats.fullyOpen += 1;
    else stats.rowB += 1;
    for (const [expense, encumbrance] of ledger) {
      output.rows.push([
        code,
        text(row["Account Description"]),
        poDate(row),
        formatMoney(expense),
        formatMoney(encumbrance),
        text(row["PO #"]),
        text(row["Vendor Name"]),
        text(row["Item Description"]),
      ]);
    }
  }
  if (unknownSchoolOrgs.size > 0) {
    const listing = [...unknownSchoolOrgs]
      .map(([org, po]) => ({ org, po }))
      .sort((a, b) => (a.org < b.org ? -1 : a.org > b.org ? 1 : 0));
    throw new ConversionStop("school-po-unknown-org", listing);
  }
  return output;
}

function poDate(row: Row): string {
  try {
    return formatPoDate(row["PO Date"]);
  } catch (error) {
    if (error instanceof ConversionStop && error.kind === "bad-po-date") {
      const { value } = error.detail as { value: string };
      throw new ConversionStop("bad-po-date", { po: text(row["PO #"]), value });
    }
    throw error;
  }
}

// Account code -> how many rows carry it, for codes seen more than once.
export function findDuplicates(output: OutputFile): Record<string, number> {
  const counts = new Map<string, number>();
  for (const row of output.rows) counts.set(row[0], (counts.get(row[0]) ?? 0) + 1);
  return Object.fromEntries([...counts].filter(([, count]) => count > 1));
}
