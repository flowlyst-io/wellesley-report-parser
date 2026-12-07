import { parseDec } from "./decimal.ts";

// The 12 elements of an account code, in order, with their lengths.
export const ELEMENTS: ReadonlyArray<readonly [string, number]> = [
  ["Org", 8],
  ["Fund", 4],
  ["Function", 1],
  ["Department", 3],
  ["Finance Type", 1],
  ["DOE Function", 4],
  ["Location", 2],
  ["Program", 3],
  ["Approver", 2],
  ["Object", 6],
  ["Project", 5],
  ["Rollup", 5],
];
export const ELEMENT_LENGTH: Record<string, number> = Object.fromEntries(ELEMENTS);
export const SEPARATOR = "-";
export const CODE_LENGTH =
  ELEMENTS.reduce((sum, [, length]) => sum + length, 0) + ELEMENTS.length - 1;
// A blank project, or an account with no rollup.
export const NO_CODE = "00000";

// Inquiry columns that hold the 8 middle elements, Fund .. Approver, in code order.
export const ORG_SEGMENT_COLUMNS = [
  "FUND",
  "FUNCTION",
  "DEPARTMENT",
  "FINANCE TYPE",
  "DOE FUNCTION",
  "LOCATION",
  "PROGRAM",
  "APPROVER",
] as const;
export const MIDDLE_ELEMENTS = ELEMENTS.slice(1, 9);

// A budget-data row is kept when one of these is not zero, or the account is in the YTD report.
export const INQUIRY_VALUE_COLUMNS = [
  "LY_REVISED_BUD",
  "LY_MEMO_BAL",
  "LY_ENCUMB",
  "CY_REVISED_BUD",
  "CY_MEMO_BAL",
  "CY_ENCUMB",
  "CY_REQ",
] as const;
export const INQUIRY_FY27_COLUMNS = ["CY_REVISED_BUD", "CY_MEMO_BAL", "CY_ENCUMB", "CY_REQ"] as const;
export const INQUIRY_COLUMNS: readonly string[] = [
  "ORG",
  "DESC",
  "OBJECT",
  "PROJECT",
  "ACCT DESCRIPTION",
  "TYPE",
  ...ORG_SEGMENT_COLUMNS,
  ...INQUIRY_VALUE_COLUMNS,
  "CY_REMAIN_BUD",
  "LTD_REVISED_BUD",
  "LTD_ACTUALS",
];
export const BUDGET_REPORT_COLUMNS: readonly string[] = [
  "ORG",
  "OBJECT",
  "PROJECT",
  "ACCOUNT DESCRIPTION",
  "TYPE",
  "ROLLUP",
  "REVISED BUDGET",
  "YTD ACTUAL",
  "ENCUMBRANCE/REQ",
];
export const PO_REPORT_COLUMNS: readonly string[] = [
  "Account Description",
  "Org Code",
  "Object Code",
  "Project Code",
  "PO #",
  "Vendor Name",
  "PO Date",
  "Ordered Amount",
  "Open Amount",
  "Item Description",
];

// School POs start with 32; every other prefix in a town-wide export is the town.
export const SCHOOL_PO_PREFIX = "32";

// Fund 0031 is capital projects. Other accounts count as capital when their
// life-to-date figure matches the YTD report and differs from this year's by more than this.
export const CAPITAL_FUND = "0031";
export const CAPITAL_MIN_GAP = parseDec("1");
