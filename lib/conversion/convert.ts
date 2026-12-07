import type { Cell } from "./cell.ts";
import {
  buildBudgetData,
  buildBudgetTracker,
  buildInquiryIndex,
  buildOrgMap,
  buildPurchaseOrders,
  buildRollupMap,
  findDuplicates,
  resolveFy27,
  splitBudgetRowsByType,
  PURCHASE_ORDERS_FILE,
} from "./builders.ts";
import type { Checks, OutputFile } from "./builders.ts";
import { BUDGET_REPORT_COLUMNS, INQUIRY_COLUMNS, PO_REPORT_COLUMNS } from "./constants.ts";
import { add, parseDec, ZERO } from "./decimal.ts";
import type { Dec } from "./decimal.ts";
import type { ReportKind } from "./detect.ts";
import { ConversionStop } from "./helpers.ts";
import type { Row, StopKind } from "./helpers.ts";
import { rowsToRecords } from "./records.ts";

export type ReportInput = { fileName: string; rows: Cell[][] };
export type ConvertInput = Record<ReportKind, ReportInput>;

export type FundTotal = { fund: string; budget: Dec; actual: Dec; encumbrance: Dec; accounts: number };

export type ConversionChecks = {
  // The sums of the cells written to the budget tracker file, by fund.
  fundTotals: FundTotal[];
  allFunds: FundTotal;
  poLinesLeftOut: number;
  capitalSwitched: number;
  skippedRows: Record<string, number>;
};

export type StopResult = { kind: StopKind; detail: unknown };

export type ConvertResult =
  | { ok: true; files: OutputFile[]; checks: ConversionChecks }
  // A duplicate-codes stop also carries the files, for the headless runner.
  | { ok: false; stop: StopResult; files?: OutputFile[] };

export type MissingColumns = { report: ReportKind; fileName: string; missing: string[]; present: string[] };
export type DuplicateCode = { code: string; file: string; times: number };

const REQUIRED: Record<ReportKind, readonly string[]> = {
  inquiry: INQUIRY_COLUMNS,
  ytd: BUDGET_REPORT_COLUMNS,
  po: PO_REPORT_COLUMNS,
};

const FUND_INDEX = 1;

const emptyTotal = (fund: string): FundTotal => ({
  fund,
  budget: ZERO,
  actual: ZERO,
  encumbrance: ZERO,
  accounts: 0,
});

function addRow(total: FundTotal, row: string[]): void {
  total.budget = add(total.budget, parseDec(row[2]));
  total.actual = add(total.actual, parseDec(row[3]));
  total.encumbrance = add(total.encumbrance, parseDec(row[4]));
  total.accounts += 1;
}

export function fundTotals(tracker: OutputFile): { byFund: FundTotal[]; all: FundTotal } {
  const byFund = new Map<string, FundTotal>();
  const all = emptyTotal("ALL");
  for (const row of tracker.rows) {
    const fund = row[0].split("-")[FUND_INDEX];
    const total = byFund.get(fund) ?? emptyTotal(fund);
    byFund.set(fund, total);
    addRow(total, row);
    addRow(all, row);
  }
  return { byFund: [...byFund.values()].sort((a, b) => (a.fund < b.fund ? -1 : a.fund > b.fund ? 1 : 0)), all };
}

const byFileThenCode = (a: DuplicateCode, b: DuplicateCode) =>
  a.file !== b.file ? (a.file < b.file ? -1 : 1) : a.code < b.code ? -1 : a.code > b.code ? 1 : 0;

export function convert(input: ConvertInput): ConvertResult {
  const reports = (Object.keys(REQUIRED) as ReportKind[]).map((report) => ({
    report,
    fileName: input[report].fileName,
    ...rowsToRecords(input[report].rows, REQUIRED[report]),
  }));
  const incomplete = reports.filter((r) => r.missing.length > 0);
  if (incomplete.length > 0) {
    const detail: MissingColumns[] = incomplete.map((r) => ({
      report: r.report,
      fileName: r.fileName,
      missing: r.missing,
      present: r.header.filter((name) => name),
    }));
    return { ok: false, stop: { kind: "missing-columns", detail } };
  }
  const records = Object.fromEntries(reports.map((r) => [r.report, r.records])) as Record<ReportKind, Row[]>;

  try {
    const { expenseRows } = splitBudgetRowsByType(records.ytd);
    const orgMap = buildOrgMap(records.inquiry);
    const { rollups } = buildRollupMap(expenseRows);
    const inquiryIndex = buildInquiryIndex(records.inquiry);
    const { records: fy27Records } = resolveFy27(expenseRows, inquiryIndex, orgMap);

    const checks: Checks = { skippedRows: {} };
    const budgetData = buildBudgetData(inquiryIndex, fy27Records, orgMap, rollups, checks);
    const tracker = buildBudgetTracker(fy27Records, orgMap, checks);
    const purchaseOrders = buildPurchaseOrders(records.po, orgMap, rollups, checks);
    const files = [budgetData, tracker, purchaseOrders];

    const duplicates: DuplicateCode[] = [budgetData, tracker].flatMap((output) =>
      Object.entries(findDuplicates(output)).map(([code, times]) => ({ code, file: output.name, times })),
    );
    if (duplicates.length > 0) {
      return { ok: false, stop: { kind: "duplicate-codes", detail: duplicates.sort(byFileThenCode) }, files };
    }

    const totals = fundTotals(tracker);
    return {
      ok: true,
      files,
      checks: {
        fundTotals: totals.byFund,
        allFunds: totals.all,
        poLinesLeftOut: checks.skippedRows[PURCHASE_ORDERS_FILE] ?? 0,
        capitalSwitched: fy27Records.filter((record) => record.source === "capital").length,
        skippedRows: checks.skippedRows,
      },
    };
  } catch (error) {
    if (error instanceof ConversionStop) return { ok: false, stop: { kind: error.kind, detail: error.detail } };
    throw error;
  }
}
