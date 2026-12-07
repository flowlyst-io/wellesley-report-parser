import type { Cell } from "./conversion/cell.ts";
import type { ConvertInput } from "./conversion/convert.ts";
import type { ReportKind } from "./conversion/detect.ts";

export const REPORTS: readonly { kind: ReportKind; label: string }[] = [
  { kind: "ytd", label: "YTD Budget Report" },
  { kind: "inquiry", label: "Account Inquiry" },
  { kind: "po", label: "Open Purchase Orders by Account" },
];

export const reportLabel = (kind: ReportKind): string => REPORTS.find((report) => report.kind === kind)?.label ?? kind;

export type PickedFile =
  | { id: number; name: string; status: "reading" }
  | { id: number; name: string; status: "failed"; message: string }
  | {
      id: number;
      name: string;
      status: "ready";
      rows: Cell[][];
      rowCount: number;
      detected: ReportKind | null;
      chosen: ReportKind | null;
    };

export type ReadyFile = Extract<PickedFile, { status: "ready" }>;

// The report a file stands for: what its columns say, or what the user picked.
export const reportOf = (file: ReadyFile): ReportKind | null => file.chosen ?? file.detected;

export const isXlsxName = (name: string): boolean => name.toLowerCase().endsWith(".xlsx");

export function filesFor(files: readonly PickedFile[], kind: ReportKind): ReadyFile[] {
  return files.filter((file): file is ReadyFile => file.status === "ready" && reportOf(file) === kind);
}

export const needsAnswer = (file: PickedFile): file is ReadyFile => file.status === "ready" && reportOf(file) === null;

// "Make the files" waits until every report has exactly one file and nothing is
// still being read or waiting for an answer. Files that failed to read do not block.
export function readyToConvert(files: readonly PickedFile[]): boolean {
  if (files.some((file) => file.status === "reading" || needsAnswer(file))) return false;
  return REPORTS.every((report) => filesFor(files, report.kind).length === 1);
}

export function toConvertInput(files: readonly PickedFile[]): ConvertInput {
  const input = {} as ConvertInput;
  for (const { kind } of REPORTS) {
    const [file] = filesFor(files, kind);
    input[kind] = { fileName: file.name, rows: file.rows };
  }
  return input;
}
