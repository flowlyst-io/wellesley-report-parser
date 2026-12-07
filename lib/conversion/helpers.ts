import { text } from "./cell.ts";
import type { Cell } from "./cell.ts";
import {
  CAPITAL_FUND,
  CAPITAL_MIN_GAP,
  ELEMENTS,
  ELEMENT_LENGTH,
  SEPARATOR,
} from "./constants.ts";
import { abs, cmp, decFromNumber, isZero, neg, parseDec, sub, ZERO } from "./decimal.ts";
import type { Dec } from "./decimal.ts";

export type StopKind =
  | "missing-columns"
  | "org-conflict"
  | "inquiry-duplicate-key"
  | "school-po-unknown-org"
  | "bad-po-date"
  | "bad-number"
  | "duplicate-codes";

// A reason the run cannot produce files. Written without parameter properties
// so Node can run this file unbuilt.
export class ConversionStop extends Error {
  kind: StopKind;
  detail: unknown;
  constructor(kind: StopKind, detail: unknown) {
    super(kind);
    this.kind = kind;
    this.detail = detail;
  }
}

export type Row = Record<string, Cell>;

const isDec = (value: Cell | Dec): value is Dec =>
  typeof value === "object" && value !== null && "units" in value;

export function pad(value: Cell, length: number): string {
  return text(value).padStart(length, "0");
}

// Every space becomes "_", not only the first.
export function normalizeRollup(value: Cell): string {
  return text(value).split(" ").join("_");
}

export function buildAccountCode(
  org: Cell,
  middle: readonly Cell[],
  objectCode: Cell,
  project: Cell,
  rollup: Cell,
): string {
  const values: Cell[] = [org, ...middle, objectCode, project, normalizeRollup(rollup)];
  if (values.length !== ELEMENTS.length) {
    throw new Error(`expected ${ELEMENTS.length} element values, got ${values.length}`);
  }
  return values.map((value, i) => pad(value, ELEMENTS[i][1])).join(SEPARATOR);
}

const KEY_SEPARATOR = "|";

export function accountKey(org: Cell, objectCode: Cell, project: Cell): string {
  return [
    pad(org, ELEMENT_LENGTH["Org"]),
    pad(objectCode, ELEMENT_LENGTH["Object"]),
    pad(project, ELEMENT_LENGTH["Project"]),
  ].join(KEY_SEPARATOR);
}

export function keyParts(key: string): { org: string; object: string; project: string } {
  const [org, object, project] = key.split(KEY_SEPARATOR);
  return { org, object, project };
}

export function toDecimal(value: Cell | Dec): Dec {
  if (isDec(value)) return value;
  if (value === null || text(value) === "") return ZERO;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new ConversionStop("bad-number", { value: String(value) });
    return decFromNumber(value);
  }
  if (typeof value === "string") {
    try {
      return parseDec(text(value).split(",").join(""));
    } catch {
      throw new ConversionStop("bad-number", { value: text(value) });
    }
  }
  throw new ConversionStop("bad-number", { value: text(value) });
}

const REAL_DATE_TEXT = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;

// Text must start with YYYY-MM-DD and name a real day, as strptime requires.
export function formatPoDate(value: Cell): string {
  if (typeof value === "object" && value !== null) return `${value.m}/${value.d}/${value.y}`;
  const raw = text(value);
  const match = REAL_DATE_TEXT.exec(raw.slice(0, 10));
  if (raw === "" || !match) throw new ConversionStop("bad-po-date", { value: raw });
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const real = new Date(0);
  real.setUTCFullYear(y, m - 1, d);
  const realDay = y >= 1 && real.getUTCFullYear() === y && real.getUTCMonth() === m - 1 && real.getUTCDate() === d;
  if (m < 1 || m > 12 || !realDay) {
    throw new ConversionStop("bad-po-date", { value: raw });
  }
  return `${m}/${d}/${y}`;
}

export function poPaid(ordered: Cell | Dec, openAmount: Cell | Dec): Dec {
  return sub(toDecimal(ordered), toDecimal(openAmount));
}

// A PO line as ledger entries of [expense, encumbrance]: row A issues the PO
// at the ordered amount; row B, only when something was paid, moves the paid
// amount from encumbrance to expense.
export function poLedgerRows(ordered: Cell | Dec, openAmount: Cell | Dec): Array<[Dec, Dec]> {
  const paid = poPaid(ordered, openAmount);
  const rows: Array<[Dec, Dec]> = [[ZERO, toDecimal(ordered)]];
  if (cmp(paid, ZERO) > 0) rows.push([paid, neg(paid)]);
  return rows;
}

// The LTD half of the capital rule. allowZero reads the rule literally.
export function ltdMatch(
  ytdBudget: Cell | Dec,
  ytdActual: Cell | Dec,
  inquiryRow: Row,
  allowZero = false,
): boolean {
  const pairs: Array<[Dec, Dec, Dec]> = [
    [toDecimal(ytdBudget), toDecimal(inquiryRow["LTD_REVISED_BUD"] ?? null), toDecimal(inquiryRow["CY_REVISED_BUD"] ?? null)],
    [toDecimal(ytdActual), toDecimal(inquiryRow["LTD_ACTUALS"] ?? null), toDecimal(inquiryRow["CY_MEMO_BAL"] ?? null)],
  ];
  return pairs.some(
    ([ytd, ltd, cy]) =>
      cmp(ytd, ltd) === 0 && (allowZero || !isZero(ltd)) && cmp(abs(sub(ltd, cy)), CAPITAL_MIN_GAP) > 0,
  );
}

// Every account in the capital fund, plus any account whose YTD figure is a
// non-zero life-to-date one. Without the non-zero part, ordinary accounts whose
// LTD, YTD and budget are all 0 would match by accident.
export function isCapitalProject(
  fund: string,
  ytdBudget: Cell | Dec,
  ytdActual: Cell | Dec,
  inquiryRow: Row,
): boolean {
  if (fund === CAPITAL_FUND) return true;
  return ltdMatch(ytdBudget, ytdActual, inquiryRow, false);
}
