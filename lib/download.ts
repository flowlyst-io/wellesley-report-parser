import { toCsv } from "./conversion/csv.ts";
import type { OutputFile } from "./conversion/builders.ts";

export const ZIP_NAME = "wellesley-import-files.zip";

function saveBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadCsv(file: OutputFile, includeHeader: boolean): void {
  const csv = toCsv(file.header, file.rows, includeHeader);
  saveBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), file.name);
}

export async function downloadZip(files: readonly OutputFile[], includeHeader: boolean): Promise<void> {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  for (const file of files) zip.file(file.name, toCsv(file.header, file.rows, includeHeader));
  saveBlob(await zip.generateAsync({ type: "blob" }), ZIP_NAME);
}
