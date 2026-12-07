import * as XLSX from "xlsx";
import type { Cell, CellDate } from "./cell.ts";

export class ReadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReadError";
  }
}

const ZIP_SIGNATURE = [0x50, 0x4b, 0x03, 0x04];

// SheetJS keeps an error cell's code and no text; Excel's codes map to these.
const ERROR_TEXT: Record<number, string> = {
  0x00: "#NULL!",
  0x07: "#DIV/0!",
  0x0f: "#VALUE!",
  0x17: "#REF!",
  0x1d: "#NAME?",
  0x24: "#NUM!",
  0x2a: "#N/A",
  0x2b: "#GETTING_DATA",
};

const isDateFormat = (format: string | undefined): boolean =>
  format !== undefined && Boolean((XLSX.SSF as { is_date(f: string): boolean }).is_date(format));

const DAY_MS = 86_400_000;

// Date arithmetic is UTC throughout: local-time getters would shift the day
// with the machine's time zone.
function cellDateFromSerial(serial: number, date1904: boolean): CellDate {
  const day = Math.floor(serial);
  const seconds = Math.round((serial - day) * 86_400);
  const epoch = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
  // The 1900 system counts a day that never existed, so serials below 60 sit one day later.
  const shift = !date1904 && serial > 0 && serial < 60 ? 1 : 0;
  const at = new Date(epoch + (day + shift) * DAY_MS + seconds * 1000);
  return {
    y: at.getUTCFullYear(),
    m: at.getUTCMonth() + 1,
    d: at.getUTCDate(),
    H: at.getUTCHours(),
    M: at.getUTCMinutes(),
    S: at.getUTCSeconds(),
  };
}

export function cellFromSheetJs(cell: XLSX.CellObject | undefined, date1904: boolean): Cell {
  if (!cell) return null;
  const type: string = cell.t;
  switch (type) {
    case "z":
      return null;
    case "s":
    case "str":
      return cell.v === undefined || cell.v === null ? null : String(cell.v);
    case "n":
      if (typeof cell.v !== "number") return null;
      return isDateFormat(typeof cell.z === "string" ? cell.z : undefined) ? cellDateFromSerial(cell.v, date1904) : cell.v;
    case "b":
      return Boolean(cell.v);
    case "e":
      return cell.w ?? ERROR_TEXT[Number(cell.v)] ?? String(cell.v);
    default:
      return null;
  }
}

function hasZipSignature(bytes: Uint8Array): boolean {
  return ZIP_SIGNATURE.every((byte, i) => bytes[i] === byte);
}

// The first sheet as rows of cells, row 0 being the header. Raw values are used
// throughout, never the formatted text, and nothing is trimmed here.
export function readFirstSheet(data: ArrayBuffer | Uint8Array): Cell[][] {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  // SheetJS reads any text as a one-column CSV sheet instead of failing.
  if (!hasZipSignature(bytes)) {
    throw new ReadError("This is not an Excel (.xlsx) file.");
  }
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(bytes, { type: "array", cellDates: false, cellNF: true, cellText: false, dense: false });
  } catch {
    throw new ReadError("This Excel file could not be opened.");
  }
  const sheet = workbook.Sheets[workbook.SheetNames[0] ?? ""];
  if (!sheet) throw new ReadError("This Excel file has no sheet.");
  const date1904 = Boolean(workbook.Workbook?.WBProps?.date1904);

  const present: Array<[number, number, XLSX.CellObject]> = [];
  let lastRow = -1;
  let lastColumn = -1;
  for (const address of Object.keys(sheet)) {
    if (address.startsWith("!")) continue;
    const { r, c } = XLSX.utils.decode_cell(address);
    present.push([r, c, sheet[address] as XLSX.CellObject]);
    if (r > lastRow) lastRow = r;
    if (c > lastColumn) lastColumn = c;
  }
  const rows: Cell[][] = Array.from({ length: lastRow + 1 }, () => new Array<Cell>(lastColumn + 1).fill(null));
  for (const [r, c, cell] of present) rows[r][c] = cellFromSheetJs(cell, date1904);
  return rows;
}
