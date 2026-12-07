const NEEDS_QUOTES = /[",\r\n]/;

const field = (value: string): string =>
  NEEDS_QUOTES.test(value) ? `"${value.split('"').join('""')}"` : value;

// Writes as Python's csv.writer with QUOTE_MINIMAL does: every row, the last
// included, ends in \r\n, and there is no byte-order mark.
export function toCsv(header: readonly string[], rows: readonly (readonly string[])[], includeHeader: boolean): string {
  const lines = includeHeader ? [header, ...rows] : rows;
  return lines.map((line) => `${line.map(field).join(",")}\r\n`).join("");
}
