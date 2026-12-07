// Runs the same conversion as the page, on files, for checking it against another converter.
// Needs Node 22.18 or newer, which runs .ts files as they are; on an older 22 add --experimental-strip-types.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { text } from "../lib/conversion/cell.ts";
import { convert, fundTotals } from "../lib/conversion/convert.ts";
import type { ConvertInput } from "../lib/conversion/convert.ts";
import { toCsv } from "../lib/conversion/csv.ts";
import { detectReport } from "../lib/conversion/detect.ts";
import type { ReportKind } from "../lib/conversion/detect.ts";
import { formatMoney } from "../lib/conversion/decimal.ts";
import { readFirstSheet } from "../lib/conversion/readSheet.ts";

const USAGE = "usage: node scripts/convert.ts --inquiry <xlsx> --ytd <xlsx> --po <xlsx> --out <dir>";

const { values } = parseArgs({
  options: {
    inquiry: { type: "string" },
    ytd: { type: "string" },
    po: { type: "string" },
    out: { type: "string" },
  },
  strict: false,
});

const paths = { inquiry: values.inquiry, ytd: values.ytd, po: values.po };
if (
  typeof paths.inquiry !== "string" ||
  typeof paths.ytd !== "string" ||
  typeof paths.po !== "string" ||
  typeof values.out !== "string"
) {
  console.error(USAGE);
  process.exit(2);
}
const outDir = values.out;

const input = {} as ConvertInput;
for (const kind of ["inquiry", "ytd", "po"] as ReportKind[]) {
  const path = paths[kind] as string;
  const rows = readFirstSheet(readFileSync(path));
  const detected = detectReport((rows[0] ?? []).map(text));
  if (detected !== kind) {
    console.error(`detection mismatch: ${kind}`);
    process.exit(3);
  }
  input[kind] = { fileName: path.split("/").pop() ?? path, rows };
  console.log(`${kind}: ${rows.length - 1} rows read`);
}

const result = convert(input);
if (!result.ok && !result.files) {
  console.error(`stopped: ${result.stop.kind}`);
  process.exit(1);
}
const files = result.ok ? result.files : result.files ?? [];

mkdirSync(outDir, { recursive: true });
for (const file of files) {
  writeFileSync(join(outDir, file.name), toCsv(file.header, file.rows, true));
  console.log(`${file.name}: ${file.rows.length} rows`);
}

const tracker = files.find((file) => file.name === "budget-tracker.csv");
if (tracker) {
  const { byFund, all } = fundTotals(tracker);
  const rows = [...byFund, all].map((total) => [
    total.fund,
    formatMoney(total.budget),
    formatMoney(total.actual),
    formatMoney(total.encumbrance),
    String(total.accounts),
  ]);
  writeFileSync(
    join(outDir, "fund-totals.csv"),
    toCsv(["Fund", "Budget", "Actual", "Encumbrance", "Accounts"], rows, true),
  );
}

if (result.ok) {
  console.log(`po lines left out: ${result.checks.poLinesLeftOut}`);
  console.log(`capital accounts switched: ${result.checks.capitalSwitched}`);
  process.exit(0);
}
const duplicates = (result.stop.detail as unknown[]).length;
console.error(`stopped: ${result.stop.kind} (${duplicates} codes)`);
process.exit(1);
