// Every value here is invented. Ported from the reference script's tests for the
// builders and the maps, plus the stops, checks and exact sums this app adds.
import { describe, expect, it } from "vitest";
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
} from "./builders.ts";
import type { Checks, InquiryIndex, OrgMap } from "./builders.ts";
import { BUDGET_REPORT_COLUMNS, INQUIRY_COLUMNS, PO_REPORT_COLUMNS } from "./constants.ts";
import { convert, fundTotals } from "./convert.ts";
import type { ConvertInput } from "./convert.ts";
import { formatMoney } from "./decimal.ts";
import { ConversionStop } from "./helpers.ts";
import type { Row } from "./helpers.ts";

const MIDDLE = ["0001", "2", "210", "1", "1234", "05", "123", "40"];
const CAPITAL_MIDDLE = ["0031", ...MIDDLE.slice(1)];
const SCHOOL_ORG = "12345678";
const CAPITAL_ORG = "31000001";
const TOWN_ORG = "01000001";

const inquiryRow = (overrides: Row = {}): Row => ({
  ORG: SCHOOL_ORG,
  DESC: "Example Org",
  OBJECT: "512345",
  PROJECT: "",
  "ACCT DESCRIPTION": "Example Supplies",
  TYPE: "E",
  FUND: "0001",
  FUNCTION: "2",
  DEPARTMENT: "210",
  "FINANCE TYPE": "1",
  "DOE FUNCTION": "1234",
  LOCATION: "05",
  PROGRAM: "123",
  APPROVER: "40",
  LY_REVISED_BUD: 0,
  LY_MEMO_BAL: 0,
  LY_ENCUMB: 0,
  CY_REVISED_BUD: 0,
  CY_MEMO_BAL: 0,
  CY_ENCUMB: 0,
  CY_REQ: 0,
  CY_REMAIN_BUD: 0,
  LTD_REVISED_BUD: 0,
  LTD_ACTUALS: 0,
  ...overrides,
});

const ytdRow = (overrides: Row = {}): Row => ({
  ORG: SCHOOL_ORG,
  OBJECT: "512345",
  PROJECT: "",
  "ACCOUNT DESCRIPTION": "Example Supplies",
  TYPE: "E",
  ROLLUP: "210 1",
  "REVISED BUDGET": 100,
  "YTD ACTUAL": 40,
  "ENCUMBRANCE/REQ": 10,
  ...overrides,
});

const poRow = (overrides: Row = {}): Row => ({
  "Account Description": "Example Supplies",
  "Org Code": SCHOOL_ORG,
  "Object Code": "512345",
  "Project Code": "",
  "PO #": "32000001",
  "Vendor Name": "Example Supplies, Inc",
  "PO Date": { y: 2025, m: 8, d: 4, H: 0, M: 0, S: 0 },
  "Ordered Amount": 250.75,
  "Open Amount": 200.5,
  "Item Description": "Example item",
  ...overrides,
});

const orgMap = (...entries: Array<[string, string[]]>): OrgMap => new Map(entries);
const freshChecks = (): Checks => ({ skippedRows: {} });

function budgetDataFor(inquiryRows: Row[], ytdRows: Row[], map: OrgMap = orgMap([SCHOOL_ORG, MIDDLE])) {
  const index = buildInquiryIndex(inquiryRows);
  const { rollups } = buildRollupMap(ytdRows);
  const { records } = resolveFy27(ytdRows, index, map);
  return buildBudgetData(index, records, map, rollups, freshChecks());
}

function trackerFor(inquiryRows: Row[], ytdRows: Row[], map: OrgMap = orgMap([SCHOOL_ORG, MIDDLE])) {
  const index = buildInquiryIndex(inquiryRows);
  const { records } = resolveFy27(ytdRows, index, map);
  return buildBudgetTracker(records, map, freshChecks());
}

const asRows = (header: readonly string[], records: Row[]): Cell[][] => [
  [...header],
  ...records.map((record) => header.map((name) => record[name] ?? null)),
];

function input(inquiry: Row[], ytd: Row[], po: Row[]): ConvertInput {
  return {
    inquiry: { fileName: "inquiry.xlsx", rows: asRows(INQUIRY_COLUMNS, inquiry) },
    ytd: { fileName: "ytd.xlsx", rows: asRows(BUDGET_REPORT_COLUMNS, ytd) },
    po: { fileName: "po.xlsx", rows: asRows(PO_REPORT_COLUMNS, po) },
  };
}

describe("budget data rows", () => {
  it("drops a row with all seven amounts zero", () => {
    expect(budgetDataFor([inquiryRow()], []).rows).toHaveLength(0);
  });

  it("keeps a row with only LY_ENCUMB not zero", () => {
    const output = budgetDataFor([inquiryRow({ LY_ENCUMB: 100 })], []);
    expect(output.rows).toHaveLength(1);
  });

  it("keeps an account in the YTD report even when all seven inquiry amounts are zero", () => {
    expect(budgetDataFor([inquiryRow()], [ytdRow()]).rows).toHaveLength(1);
  });

  it("falls back to DESC for a blank ACCT DESCRIPTION, and otherwise uses it", () => {
    const blank = budgetDataFor([inquiryRow({ "ACCT DESCRIPTION": "  ", LY_ENCUMB: 1 })], []);
    expect(blank.rows[0][1]).toBe("Example Org");
    const filled = budgetDataFor([inquiryRow({ LY_ENCUMB: 1 })], []);
    expect(filled.rows[0][1]).toBe("Example Supplies");
  });

  it("takes this year's figures from the inquiry for an account not in the YTD report", () => {
    const output = budgetDataFor([inquiryRow({ CY_REVISED_BUD: 500, CY_MEMO_BAL: 30, CY_ENCUMB: 8, CY_REQ: 2 })], []);
    expect(output.rows[0].slice(4)).toEqual(["500.00", "40.00"]);
  });

  it("writes expense plus encumbrance as the actual", () => {
    const output = budgetDataFor([inquiryRow({ LY_MEMO_BAL: 70, LY_ENCUMB: 5 })], []);
    expect(output.rows[0][3]).toBe("75.00");
  });

  it("takes FY-1 from the inquiry and FY from the YTD report", () => {
    const output = budgetDataFor(
      [inquiryRow({ LY_REVISED_BUD: 90, LY_MEMO_BAL: 80 })],
      [ytdRow({ "REVISED BUDGET": 100, "YTD ACTUAL": 40, "ENCUMBRANCE/REQ": 10 })],
    );
    expect(output.rows[0].slice(2)).toEqual(["90.00", "80.00", "100.00", "50.00"]);
  });

  it("writes rows in the inquiry's expense-row order", () => {
    const rows = [
      inquiryRow({ OBJECT: "600003", LY_ENCUMB: 1 }),
      inquiryRow({ OBJECT: "600001", LY_ENCUMB: 1 }),
      inquiryRow({ OBJECT: "600002", LY_ENCUMB: 1 }),
    ];
    const objects = budgetDataFor(rows, []).rows.map((row) => row[0].split("-")[9]);
    expect(objects).toEqual(["600003", "600001", "600002"]);
  });

  it("has no FY+1 column", () => {
    expect(budgetDataFor([inquiryRow()], []).header).not.toContain("FY+1 Budget");
  });
});

describe("budget tracker rows", () => {
  it("writes encumbrance from ENCUMBRANCE/REQ alone and the rollup with an underscore", () => {
    const output = trackerFor([inquiryRow({ CY_REQ: 7 })], [ytdRow({ "ENCUMBRANCE/REQ": 10 })]);
    expect(output.rows[0].slice(2)).toEqual(["100.00", "40.00", "10.00"]);
    expect(output.rows[0][0].split("-")[11]).toBe("210_1");
  });

  it("writes rows in the YTD expense-row order", () => {
    const ytd = [ytdRow({ OBJECT: "600003" }), ytdRow({ OBJECT: "600001" }), ytdRow({ OBJECT: "600002" })];
    const objects = trackerFor([], ytd).rows.map((row) => row[0].split("-")[9]);
    expect(objects).toEqual(["600003", "600001", "600002"]);
  });

  it("leaves out an account whose org is not in the inquiry, and counts it", () => {
    const checks = freshChecks();
    const { records } = resolveFy27([ytdRow({ ORG: TOWN_ORG })], new Map(), orgMap([SCHOOL_ORG, MIDDLE]));
    const output = buildBudgetTracker(records, orgMap([SCHOOL_ORG, MIDDLE]), checks);
    expect(output.rows).toHaveLength(0);
    expect(checks.skippedRows["budget-tracker.csv"]).toBe(1);
  });
});

describe("capital account", () => {
  const inquiry = [
    inquiryRow({ ORG: CAPITAL_ORG, CY_REVISED_BUD: 1000, CY_MEMO_BAL: 0, CY_ENCUMB: 20, CY_REQ: 5 }),
  ];
  const ytd = [
    ytdRow({ ORG: CAPITAL_ORG, "REVISED BUDGET": 9000000, "YTD ACTUAL": 7500000, "ENCUMBRANCE/REQ": 50 }),
  ];
  const map = orgMap([CAPITAL_ORG, CAPITAL_MIDDLE]);

  it("takes this year's figures from the inquiry in both files", () => {
    expect(trackerFor(inquiry, ytd, map).rows[0].slice(2)).toEqual(["1000.00", "0.00", "25.00"]);
    const budgetData = budgetDataFor(inquiry, ytd, map);
    expect(budgetData.rows[0].slice(4)).toEqual(["1000.00", "25.00"]);
  });

  it("marks the source as capital", () => {
    const { records } = resolveFy27(ytd, buildInquiryIndex(inquiry), map);
    expect(records[0].source).toBe("capital");
  });

  it("keeps the YTD figures for an ordinary account", () => {
    const { records } = resolveFy27([ytdRow()], buildInquiryIndex([inquiryRow()]), orgMap([SCHOOL_ORG, MIDDLE]));
    expect(records[0].source).toBe("ytd");
  });
});

describe("purchase orders", () => {
  const map = orgMap([SCHOOL_ORG, MIDDLE]);

  it("writes two rows for a partly paid line and one for a fully open line", () => {
    const output = buildPurchaseOrders(
      [poRow(), poRow({ "PO #": "32000002", "Ordered Amount": 130.6, "Open Amount": 130.6 })],
      map,
      new Map(),
      freshChecks(),
    );
    expect(output.rows).toHaveLength(3);
    const [a, b] = output.rows;
    for (const column of [0, 1, 2, 5, 6, 7]) expect(a[column]).toBe(b[column]);
    expect(a[2]).toBe("8/4/2025");
    const column = (index: number) =>
      output.rows.reduce((sum, row) => sum + Number(row[index]), 0).toFixed(2);
    expect(column(4)).toBe("331.10");
    expect(column(3)).toBe("50.25");
    expect(output.po?.fullyOpen).toBe(1);
    expect(output.po?.rowB).toBe(1);
    expect(a[0].split("-")[11]).toBe("00000");
    expect(output.po?.noRollupByFund).toEqual({ "0001": 2 });
  });

  it("uses the rollup from the YTD report for the same account", () => {
    const { rollups } = buildRollupMap([ytdRow()]);
    const output = buildPurchaseOrders([poRow()], map, rollups, freshChecks());
    expect(output.rows[0][0].split("-")[11]).toBe("210_1");
  });

  it("drops a town line, counts it, and keeps the sums to the school lines", () => {
    const checks = freshChecks();
    const output = buildPurchaseOrders(
      [
        poRow({ "Org Code": TOWN_ORG, "PO #": "16000001", "Ordered Amount": 999, "Open Amount": 999 }),
        poRow({ "Ordered Amount": 100, "Open Amount": 60 }),
      ],
      map,
      new Map(),
      checks,
    );
    expect(checks.skippedRows["purchase-orders.csv"]).toBe(1);
    expect(output.rows.map((row) => row[5])).toEqual(["32000001", "32000001"]);
    expect(formatMoney(output.sourceSums["Encumbrance"])).toBe("60.00");
  });

  it("stops on a school PO whose org the inquiry does not have", () => {
    const run = () =>
      buildPurchaseOrders([poRow({ "Org Code": "19999999", "PO #": "32000099" })], map, new Map(), freshChecks());
    expect(run).toThrow(ConversionStop);
    try {
      run();
    } catch (error) {
      expect((error as ConversionStop).kind).toBe("school-po-unknown-org");
      expect((error as ConversionStop).detail).toEqual([{ org: "19999999", po: "32000099" }]);
    }
  });

  it("names the first PO per unknown org, sorted by org", () => {
    try {
      buildPurchaseOrders(
        [
          poRow({ "Org Code": "19999999", "PO #": "32000002" }),
          poRow({ "Org Code": "18888888", "PO #": "32000003" }),
          poRow({ "Org Code": "19999999", "PO #": "32000004" }),
        ],
        map,
        new Map(),
        freshChecks(),
      );
      expect.unreachable();
    } catch (error) {
      expect((error as ConversionStop).detail).toEqual([
        { org: "18888888", po: "32000003" },
        { org: "19999999", po: "32000002" },
      ]);
    }
  });

  it("stops on a bad date before the unknown-org stop, which comes after the loop", () => {
    try {
      buildPurchaseOrders(
        [poRow({ "Org Code": "19999999" }), poRow({ "PO #": "32000007", "PO Date": "" })],
        map,
        new Map(),
        freshChecks(),
      );
      expect.unreachable();
    } catch (error) {
      expect((error as ConversionStop).kind).toBe("bad-po-date");
      expect((error as ConversionStop).detail).toEqual({ po: "32000007", value: "" });
    }
  });

  it("does not read the amounts or date of a dropped town line", () => {
    const output = buildPurchaseOrders(
      [poRow({ "Org Code": TOWN_ORG, "PO #": "16000001", "Ordered Amount": "abc", "PO Date": "" })],
      map,
      new Map(),
      freshChecks(),
    );
    expect(output.rows).toHaveLength(0);
  });
});

describe("maps", () => {
  it("stops when two rows of one org have different segments", () => {
    const rows = [inquiryRow(), inquiryRow({ OBJECT: "512346", FUND: "0002" })];
    try {
      buildOrgMap(rows);
      expect.unreachable();
    } catch (error) {
      expect((error as ConversionStop).kind).toBe("org-conflict");
    }
  });

  it("maps an org with one combination to its eight middle values", () => {
    const map = buildOrgMap([inquiryRow(), inquiryRow({ OBJECT: "512346" })]);
    expect(map.get(SCHOOL_ORG)).toEqual(MIDDLE);
  });

  it("reads every inquiry row for the org map, not only expense rows", () => {
    expect(buildOrgMap([inquiryRow({ TYPE: "R" })]).has(SCHOOL_ORG)).toBe(true);
  });

  it("keeps the last rollup when a key repeats", () => {
    const { rollups, conflicts } = buildRollupMap([ytdRow({ ROLLUP: "111" }), ytdRow({ ROLLUP: "222" })]);
    expect([...rollups.values()]).toEqual(["00222"]);
    expect(conflicts).toHaveLength(1);
  });

  it("indexes expense rows only and stops on a repeated key", () => {
    const index: InquiryIndex = buildInquiryIndex([inquiryRow(), inquiryRow({ OBJECT: "512346", TYPE: "R" })]);
    expect(index.size).toBe(1);
    expect(() => buildInquiryIndex([inquiryRow(), inquiryRow()])).toThrow(ConversionStop);
  });

  it("finds repeated account codes", () => {
    const file = { name: "x", header: [], rows: [["a"], ["b"], ["a"]], sourceSums: {} };
    expect(findDuplicates(file)).toEqual({ a: 2 });
    expect(findDuplicates({ ...file, rows: [["a"], ["b"]] })).toEqual({});
  });

  it("splits expense rows from every other type, counting the rest", () => {
    const rows = [{ TYPE: "E" }, { TYPE: "E" }, { TYPE: "" }, { TYPE: "R" }];
    const { expenseRows, droppedTypes } = splitBudgetRowsByType(rows);
    expect(expenseRows).toHaveLength(2);
    expect(droppedTypes).toEqual({ "": 1, R: 1 });
  });
});

describe("convert", () => {
  const school = inquiryRow({ LY_ENCUMB: 1 });

  it("returns three files and the checks", () => {
    const result = convert(input([school], [ytdRow()], [poRow()]));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.files.map((file) => file.name)).toEqual([
      "budget-data.csv",
      "budget-tracker.csv",
      "purchase-orders.csv",
    ]);
    expect(result.checks.poLinesLeftOut).toBe(0);
    expect(result.checks.capitalSwitched).toBe(0);
  });

  it("stops on a repeated YTD account, listing the code with its times, and still carries the files", () => {
    const result = convert(input([school], [ytdRow(), ytdRow()], [poRow()]));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.stop.kind).toBe("duplicate-codes");
    const detail = result.stop.detail as Array<{ code: string; file: string; times: number }>;
    expect(detail).toHaveLength(1);
    expect(detail[0]).toMatchObject({ file: "budget-tracker.csv", times: 2 });
    expect(detail[0].code).toHaveLength(55);
    expect(result.files).toHaveLength(3);
  });

  it("sorts duplicate codes by file, then code", () => {
    const ytd = [ytdRow({ OBJECT: "600002" }), ytdRow({ OBJECT: "600001" }), ytdRow({ OBJECT: "600002" }), ytdRow({ OBJECT: "600001" })];
    const result = convert(input([school], ytd, [poRow()]));
    if (result.ok) throw new Error("expected a stop");
    const codes = (result.stop.detail as Array<{ code: string }>).map((entry) => entry.code.split("-")[9]);
    expect(codes).toEqual(["600001", "600002"]);
  });

  it("names every report with a missing column in one stop", () => {
    const base = input([school], [ytdRow()], [poRow()]);
    const ytdHeader = BUDGET_REPORT_COLUMNS.filter((name) => name !== "ROLLUP");
    const poHeader = PO_REPORT_COLUMNS.filter((name) => name !== "PO #");
    const result = convert({
      ...base,
      ytd: { fileName: "ytd.xlsx", rows: asRows(ytdHeader, [ytdRow()]) },
      po: { fileName: "po.xlsx", rows: asRows(poHeader, [poRow()]) },
    });
    if (result.ok) throw new Error("expected a stop");
    expect(result.stop.kind).toBe("missing-columns");
    expect(result.stop.detail).toEqual([
      { report: "ytd", fileName: "ytd.xlsx", missing: ["ROLLUP"], present: ytdHeader },
      { report: "po", fileName: "po.xlsx", missing: ["PO #"], present: poHeader },
    ]);
  });

  it("stops when two inquiry expense rows share a key", () => {
    const result = convert(input([school, school], [ytdRow()], [poRow()]));
    if (result.ok) throw new Error("expected a stop");
    expect(result.stop.kind).toBe("inquiry-duplicate-key");
    expect(result.stop.detail).toEqual({ keys: [{ org: SCHOOL_ORG, object: "512345", project: "00000" }] });
  });

  it("stops on a blank PO date", () => {
    const result = convert(input([school], [ytdRow()], [poRow({ "PO Date": null })]));
    if (result.ok) throw new Error("expected a stop");
    expect(result.stop.kind).toBe("bad-po-date");
  });

  it("stops on money text that is not a number, naming the report and column", () => {
    const result = convert(input([school], [ytdRow({ "REVISED BUDGET": "abc" })], [poRow()]));
    if (result.ok) throw new Error("expected a stop");
    expect(result.stop).toEqual({ kind: "bad-number", detail: { report: "ytd", column: "REVISED BUDGET", value: "abc" } });
  });

  it("stops on an org with two segment combinations", () => {
    const result = convert(input([school, inquiryRow({ OBJECT: "512346", FUND: "0002" })], [ytdRow()], [poRow()]));
    if (result.ok) throw new Error("expected a stop");
    expect(result.stop.kind).toBe("org-conflict");
  });

  it("adds exact amounts and rounds once", () => {
    const result = convert(
      input([school], [ytdRow({ "REVISED BUDGET": 0, "YTD ACTUAL": 1.004, "ENCUMBRANCE/REQ": 0.001 })], [poRow()]),
    );
    if (!result.ok) throw new Error("expected files");
    expect(result.files[0].rows[0][5]).toBe("1.01");
  });

  it("counts capital accounts that switched and po lines left out", () => {
    const result = convert(
      input(
        [inquiryRow({ ORG: CAPITAL_ORG, FUND: "0031", CY_REVISED_BUD: 10 }), school],
        [ytdRow({ ORG: CAPITAL_ORG }), ytdRow()],
        [poRow({ "Org Code": TOWN_ORG, "PO #": "16000001" }), poRow()],
      ),
    );
    if (!result.ok) throw new Error("expected files");
    expect(result.checks.capitalSwitched).toBe(1);
    expect(result.checks.poLinesLeftOut).toBe(1);
  });
});

describe("fund totals", () => {
  const tracker = {
    name: "budget-tracker.csv",
    header: [],
    sourceSums: {},
    rows: [
      ["12345678-0001-x", "a", "100.50", "10.25", "1.00"],
      ["12345678-0001-y", "b", "0.25", "-3.10", "0.00"],
      ["31000001-0031-z", "c", "1000.00", "0.00", "25.00"],
    ],
  };

  it("sums the written cells by fund, with an all-funds total", () => {
    const { byFund, all } = fundTotals(tracker);
    const view = (total: (typeof byFund)[number]) => [
      total.fund,
      formatMoney(total.budget),
      formatMoney(total.actual),
      formatMoney(total.encumbrance),
      total.accounts,
    ];
    expect(byFund.map(view)).toEqual([
      ["0001", "100.75", "7.15", "1.00", 2],
      ["0031", "1000.00", "0.00", "25.00", 1],
    ]);
    expect(view(all)).toEqual(["ALL", "1100.75", "7.15", "26.00", 3]);
  });

  it("keeps the all-funds total equal to the sum of the funds", () => {
    const { byFund, all } = fundTotals(tracker);
    const sum = byFund.reduce((total, row) => total + Number(formatMoney(row.budget)), 0);
    expect(Number(formatMoney(all.budget))).toBeCloseTo(sum, 2);
  });
});
