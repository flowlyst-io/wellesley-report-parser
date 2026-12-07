// Ported from the reference script's tests, with invented values only.
// Not ported, because this app has no such part: the element-code build
// (rollup rule, project padding and finance types match the element codes) and
// the requisition-column command-line option.
import { describe, expect, it } from "vitest";
import { text } from "./cell.ts";
import type { Cell } from "./cell.ts";
import { cmp, formatMoney, parseDec } from "./decimal.ts";
import {
  accountKey,
  buildAccountCode,
  ConversionStop,
  formatPoDate,
  isCapitalProject,
  ltdMatch,
  normalizeRollup,
  poLedgerRows,
  poPaid,
  toDecimal,
} from "./helpers.ts";

const MIDDLE = ["0001", "2", "210", "1", "1234", "05", "123", "40"];
const money = (value: Cell) => formatMoney(toDecimal(value));
const day = (y: number, m: number, d: number, time = { H: 0, M: 0, S: 0 }) => ({ y, m, d, ...time });
const segments = (code: string) => code.split("-");

describe("account code", () => {
  it("builds the 12 elements joined by dashes", () => {
    expect(buildAccountCode("12345678", MIDDLE, "512345", "", "210 1")).toBe(
      "12345678-0001-2-210-1-1234-05-123-40-512345-00000-210_1",
    );
  });

  it("is 55 characters long with 11 separators", () => {
    const code = buildAccountCode("12345678", MIDDLE, "512345", "3ABC", "210 1");
    expect(code).toHaveLength(55);
    expect((code.match(/-/g) ?? []).length).toBe(11);
  });

  it("left-pads every segment with zeros", () => {
    expect(
      buildAccountCode("2345678", ["1", "2", "10", "1", "234", "5", "12", "4"], "6070", "", ""),
    ).toBe("02345678-0001-2-010-1-0234-05-012-04-006070-00000-00000");
  });

  it("trims segments and accepts numbers", () => {
    const parts = segments(buildAccountCode(" 12345678 ", MIDDLE, 512345, null, null));
    expect(parts[0]).toBe("12345678");
    expect(parts[9]).toBe("512345");
  });

  it("turns a blank project into 00000 and left-pads a short one", () => {
    const project = (value: Cell) => segments(buildAccountCode("12345678", MIDDLE, "512345", value, ""))[10];
    expect(project("")).toBe("00000");
    expect(project(null)).toBe("00000");
    expect(project("   ")).toBe("00000");
    expect(project("3ABC")).toBe("03ABC");
    expect(project("XYZ")).toBe("00XYZ");
    expect(project("3W999")).toBe("3W999");
  });

  it("turns a space in the rollup into an underscore, every space", () => {
    const rollup = (value: Cell) => segments(buildAccountCode("12345678", MIDDLE, "512345", "", value))[11];
    expect(rollup("210 1")).toBe("210_1");
    expect(normalizeRollup(" 210 1 ")).toBe("210_1");
    expect(normalizeRollup("2 1 0")).toBe("2_1_0");
    expect(rollup("")).toBe("00000");
    expect(rollup(null)).toBe("00000");
    expect(rollup(" ")).toBe("00000");
    expect(rollup("ABC12")).toBe("ABC12");
  });

  it("throws when the middle values are not eight", () => {
    expect(() => buildAccountCode("12345678", MIDDLE.slice(0, 7), "512345", "", "")).toThrow();
  });

  it("makes the same key from numbers as from padded text", () => {
    expect(accountKey(12345678, 512345, null)).toBe(accountKey("12345678", "512345", ""));
    expect(accountKey(12345678, 512345, null).split("|")[2]).toBe("00000");
  });
});

describe("money", () => {
  it("writes whole cents", () => {
    expect(money(-12.5)).toBe("-12.50");
    expect(money(-7654321.987)).toBe("-7654321.99");
    expect(money(5)).toBe("5.00");
    expect(money(42017)).toBe("42017.00");
    expect(money("1,234.5")).toBe("1234.50");
  });

  it("rounds half up, which toFixed gets wrong", () => {
    expect(money(2.675)).toBe("2.68");
    expect(money(1.005)).toBe("1.01");
    expect(money(0.004)).toBe("0.00");
    expect(money("0.30000000000000004")).toBe("0.30");
  });

  it("sends ties away from zero", () => {
    expect(money(-2.675)).toBe("-2.68");
  });

  it("reads blank as zero", () => {
    expect(money(null)).toBe("0.00");
    expect(money("")).toBe("0.00");
    expect(money("   ")).toBe("0.00");
  });

  it("never writes negative zero", () => {
    expect(money(-0.001)).toBe("0.00");
    expect(money(-0)).toBe("0.00");
  });

  it("handles exponent forms", () => {
    expect(money(1e-7)).toBe("0.00");
    expect(money(1e21)).toBe("1000000000000000000000.00");
  });

  it("reads text that Python's Decimal reads", () => {
    expect(money(".5")).toBe("0.50");
    expect(money("+5.")).toBe("5.00");
    expect(formatMoney(parseDec("5E2"))).toBe("500.00");
  });

  it("stops on text that is not a number", () => {
    expect(() => toDecimal("abc")).toThrow(ConversionStop);
    expect(() => toDecimal(true)).toThrow(ConversionStop);
  });
});

describe("PO date", () => {
  it("writes M/d/yyyy from a date cell, dropping the time", () => {
    expect(formatPoDate(day(2025, 8, 4))).toBe("8/4/2025");
    expect(formatPoDate(day(2025, 8, 4, { H: 13, M: 5, S: 9 }))).toBe("8/4/2025");
    expect(formatPoDate(day(2025, 11, 30))).toBe("11/30/2025");
  });

  it("reads text that starts with YYYY-MM-DD", () => {
    expect(formatPoDate("2025-08-03")).toBe("8/3/2025");
    expect(formatPoDate(" 2025-11-05 ")).toBe("11/5/2025");
    expect(formatPoDate("2025-08-03 00:00:00")).toBe("8/3/2025");
  });

  it("rejects other text, impossible days and blanks", () => {
    expect(() => formatPoDate("8/3/2025")).toThrow(ConversionStop);
    expect(() => formatPoDate("2025-02-30")).toThrow(ConversionStop);
    expect(() => formatPoDate("")).toThrow(ConversionStop);
    expect(() => formatPoDate(null)).toThrow(ConversionStop);
  });
});

describe("PO amounts and ledger", () => {
  it("is exact, where floats give 0.19999999999999998", () => {
    expect(poPaid(0.3, 0.1)).toEqual(parseDec("0.2"));
    expect(cmp(poPaid(300, null), parseDec("300"))).toBe(0);
  });

  it("makes two rows for a partly paid line", () => {
    const rows = poLedgerRows(250.75, 200.5).map(([expense, encumbrance]) => [
      formatMoney(expense),
      formatMoney(encumbrance),
    ]);
    expect(rows).toEqual([
      ["0.00", "250.75"],
      ["50.25", "-50.25"],
    ]);
  });

  it("makes one row for a fully open line", () => {
    expect(poLedgerRows(130.6, 130.6)).toHaveLength(1);
  });
});

describe("capital rule", () => {
  const inquiry = (values: Record<string, Cell>) => ({
    LTD_REVISED_BUD: 0,
    CY_REVISED_BUD: 0,
    LTD_ACTUALS: 0,
    CY_MEMO_BAL: 0,
    ...values,
  });

  it("takes every account in fund 0031", () => {
    expect(isCapitalProject("0031", 0, 0, inquiry({}))).toBe(true);
  });

  it("matches a life-to-date actual that is not this year's", () => {
    expect(isCapitalProject("0001", 0, 5000000, inquiry({ LTD_ACTUALS: 5000000 }))).toBe(true);
  });

  it("matches a life-to-date budget that is not this year's", () => {
    expect(isCapitalProject("0001", 400000, 0, inquiry({ LTD_REVISED_BUD: 400000 }))).toBe(true);
  });

  it("does not match when life-to-date is within a dollar of this year", () => {
    expect(isCapitalProject("0001", 0, 1000, inquiry({ LTD_ACTUALS: 1000, CY_MEMO_BAL: 999.25 }))).toBe(false);
  });

  it("does not match a zero life-to-date, except when zero is allowed", () => {
    const row = inquiry({ CY_REVISED_BUD: 800, CY_MEMO_BAL: 123.45 });
    expect(isCapitalProject("0001", 800, 0, row)).toBe(false);
    expect(ltdMatch(800, 0, row, true)).toBe(true);
  });
});

describe("text", () => {
  it("writes whole numbers without a decimal point", () => {
    expect(text(12.0)).toBe("12");
    expect(text(32000001)).toBe("32000001");
    expect(text(1e21)).toBe("1000000000000000000000");
  });

  it("writes other numbers as Python does", () => {
    expect(text(2.5)).toBe("2.5");
    expect(text(0.0001)).toBe("0.0001");
    expect(text(0.00001)).toBe("1e-05");
    expect(text(1.5e-7)).toBe("1.5e-07");
  });

  it("trims with Python's whitespace set, which keeps the byte-order mark", () => {
    expect(text(null)).toBe("");
    expect(text(" X ")).toBe("X");
    expect(text("﻿X")).toBe("﻿X");
    expect(text("\x1cX\x85")).toBe("X");
  });

  it("writes booleans and dates as Python does", () => {
    expect(text(true)).toBe("True");
    expect(text(day(2025, 8, 4))).toBe("2025-08-04 00:00:00");
  });
});
