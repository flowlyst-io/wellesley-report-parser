export type CellDate = { y: number; m: number; d: number; H: number; M: number; S: number };

// What openpyxl hands the script for a cell: text, a number, a boolean, a
// datetime, or nothing.
export type Cell = string | number | boolean | CellDate | null;

const PY_WHITESPACE =
  "\\t\\n\\v\\f\\r\\u001c-\\u001f \\u0085\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000";
const PY_STRIP = new RegExp(`^[${PY_WHITESPACE}]+|[${PY_WHITESPACE}]+$`, "g");

// Python's str.strip() set. JS trim() also strips U+FEFF, which Python keeps.
export function pyStrip(s: string): string {
  return s.replace(PY_STRIP, "");
}

const two = (n: number) => String(n).padStart(2, "0");

function pyFloatRepr(n: number): string {
  // Python switches to scientific below 1e-4; JS only below 1e-6.
  if (!Number.isFinite(n) || Math.abs(n) >= 1e-4) return String(n);
  const [mantissa, exponent] = n.toExponential().split("e");
  const sign = exponent.startsWith("-") ? "-" : "+";
  return `${mantissa}e${sign}${exponent.replace(/^[+-]/, "").padStart(2, "0")}`;
}

// A cell as trimmed text, as the script's text() writes it. JS cannot tell an
// int from a float, and Python gives the same text for a whole float and an int.
export function text(cell: Cell): string {
  if (cell === null) return "";
  if (typeof cell === "number") {
    if (Number.isInteger(cell)) return BigInt(cell).toString();
    return pyFloatRepr(cell);
  }
  if (typeof cell === "boolean") return cell ? "True" : "False";
  if (typeof cell === "string") return pyStrip(cell);
  return `${String(cell.y).padStart(4, "0")}-${two(cell.m)}-${two(cell.d)} ${two(cell.H)}:${two(cell.M)}:${two(cell.S)}`;
}
