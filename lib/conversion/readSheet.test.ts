// Workbooks are built in memory: no fixture files.
import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";
import { text } from "./cell.ts";
import type { Cell } from "./cell.ts";
import { formatPoDate } from "./helpers.ts";
import { cellFromSheetJs, ReadError, readFirstSheet } from "./readSheet.ts";
import { rowsToRecords } from "./records.ts";

function workbookBytes(
  rows: unknown[][],
  tweak?: (sheet: XLSX.WorkSheet) => void,
  props?: { date1904: boolean },
): Uint8Array {
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  tweak?.(sheet);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Sheet1");
  if (props) book.Workbook = { WBProps: props };
  return new Uint8Array(XLSX.write(book, { type: "array", bookType: "xlsx" }));
}

describe("rowsToRecords", () => {
  it("finds a header that carries padding", () => {
    const { records, missing } = rowsToRecords([["FUNCTION    ", "OBJECT"], ["3", "512345"]], ["FUNCTION"]);
    expect(missing).toEqual([]);
    expect(records[0]["FUNCTION"]).toBe("3");
  });

  it("finds columns by name, not position", () => {
    const first = rowsToRecords([["A", "B"], ["a1", "b1"]], ["A", "B"]).records[0];
    const second = rowsToRecords([["B", "A"], ["b1", "a1"]], ["A", "B"]).records[0];
    expect([first["A"], first["B"]]).toEqual(["a1", "b1"]);
    expect([second["A"], second["B"]]).toEqual(["a1", "b1"]);
  });

  it("reports a missing required column and returns no records", () => {
    const result = rowsToRecords([["ORG", "TYPE"], ["1", "E"]], ["ORG", "OBJECT", "TYPE"]);
    expect(result.missing).toEqual(["OBJECT"]);
    expect(result.records).toEqual([]);
    expect(result.header).toEqual(["ORG", "TYPE"]);
  });

  it("reports every required column missing when there are no rows", () => {
    expect(rowsToRecords([], ["A", "B"]).missing).toEqual(["A", "B"]);
  });

  it("takes the value from the last of two columns with the same header", () => {
    const { records } = rowsToRecords([["X", "X"], ["first", "second"]], ["X"]);
    expect(records[0]["X"]).toBe("second");
  });

  it("skips blank rows and rows of only spaces", () => {
    const { records } = rowsToRecords(
      [["A", "B"], ["1", "2"], [null, null], ["   ", " "], ["3", "4"]],
      ["A"],
    );
    expect(records.map((record) => record["A"])).toEqual(["1", "3"]);
  });

  it("drops columns with a blank header and reads past a short row as null", () => {
    const { records } = rowsToRecords([["A", "", "B"], ["1", "gap"]], ["A"]);
    expect(Object.keys(records[0])).toEqual(["A", "B"]);
    expect(records[0]["B"]).toBeNull();
  });
});

describe("readFirstSheet", () => {
  it("reads raw text untrimmed and a number cell as text without a decimal point", () => {
    const rows = readFirstSheet(workbookBytes([["CODE", "PADDED   "], [12, "  keep  "]]));
    expect(rows[0][1]).toBe("PADDED   ");
    expect(rows[1][1]).toBe("  keep  ");
    expect(text(rows[1][0])).toBe("12");
  });

  it("reads booleans and leaves missing cells null", () => {
    const rows = readFirstSheet(workbookBytes([["A", "B"], [true, null], ["x", "y"]]));
    expect(rows[1]).toEqual([true, null]);
  });

  it("turns a stub cell into null", () => {
    expect(cellFromSheetJs({ t: "z" }, false)).toBeNull();
    expect(cellFromSheetJs(undefined, false)).toBeNull();
  });

  it("reads an error cell as its text, using the code when SheetJS keeps no text", () => {
    expect(cellFromSheetJs({ t: "e", v: 0x2a }, false)).toBe("#N/A");
    expect(cellFromSheetJs({ t: "e", v: 0x07 }, false)).toBe("#DIV/0!");
    expect(cellFromSheetJs({ t: "e", v: 0x2a, w: "#N/A" }, false)).toBe("#N/A");
  });

  it("keeps a plain number as a number", () => {
    expect(cellFromSheetJs({ t: "n", v: 1234.5, z: "General" }, false)).toBe(1234.5);
  });

  it("turns a date-formatted serial into a calendar date, whatever the time zone", () => {
    const serial = 45873;
    const bytes = workbookBytes([["PO Date"], [serial]], (sheet) => {
      sheet["A2"].z = "mm/dd/yyyy";
    });
    const originalZone = process.env.TZ;
    const offsets: number[] = [];
    try {
      for (const zone of ["Pacific/Honolulu", "Asia/Tokyo"]) {
        process.env.TZ = zone;
        offsets.push(new Date(2025, 7, 4).getTimezoneOffset());
        const cell = readFirstSheet(bytes)[1][0];
        expect(cell).toEqual({ y: 2025, m: 8, d: 4, H: 0, M: 0, S: 0 });
        expect(formatPoDate(cell)).toBe("8/4/2025");
      }
    } finally {
      if (originalZone === undefined) delete process.env.TZ;
      else process.env.TZ = originalZone;
    }
    // Proves the zone really changed, so the equality above is not vacuous.
    expect(offsets[0]).not.toBe(offsets[1]);
  });

  it("reads the day fraction to the second", () => {
    const cell = cellFromSheetJs({ t: "n", v: 45873.75, z: "mm/dd/yyyy" }, false);
    expect(cell).toEqual({ y: 2025, m: 8, d: 4, H: 18, M: 0, S: 0 });
  });

  it("honours the 1904 date system and the 1900 system's early serials", () => {
    expect(cellFromSheetJs({ t: "n", v: 0.5 + 1, z: "yyyy-mm-dd" }, true)).toEqual({
      y: 1904, m: 1, d: 2, H: 12, M: 0, S: 0,
    });
    expect(cellFromSheetJs({ t: "n", v: 59, z: "yyyy-mm-dd" }, false)).toEqual({
      y: 1900, m: 2, d: 28, H: 0, M: 0, S: 0,
    });
    expect(cellFromSheetJs({ t: "n", v: 61, z: "yyyy-mm-dd" }, false)).toEqual({
      y: 1900, m: 3, d: 1, H: 0, M: 0, S: 0,
    });
  });

  it("reads the date system from the workbook", () => {
    const bytes = workbookBytes([["D"], [1]], (sheet) => {
      sheet["A2"].z = "yyyy-mm-dd";
    }, { date1904: true });
    expect(readFirstSheet(bytes)[1][0]).toEqual({ y: 1904, m: 1, d: 2, H: 0, M: 0, S: 0 });
  });

  it("rejects bytes that are not a zip, such as plain text", () => {
    const csv = new TextEncoder().encode("a,b\n1,2");
    expect(() => readFirstSheet(csv)).toThrow(ReadError);
    expect(() => readFirstSheet(csv.buffer)).toThrow(ReadError);
  });

  it("rejects a zip that is not a workbook", () => {
    const notWorkbook = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3, 4, 5, 6]);
    expect(() => readFirstSheet(notWorkbook)).toThrow(ReadError);
  });

  it("reads a workbook given as an ArrayBuffer", () => {
    const bytes = workbookBytes([["A"], ["x"]]);
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const rows: Cell[][] = readFirstSheet(buffer);
    expect(rows).toEqual([["A"], ["x"]]);
  });
});
