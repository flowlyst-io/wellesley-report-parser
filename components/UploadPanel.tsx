"use client";

import { useCallback, useId, useRef, useState } from "react";
import { text } from "@/lib/conversion/cell.ts";
import { convert } from "@/lib/conversion/convert.ts";
import type { ConvertResult } from "@/lib/conversion/convert.ts";
import { detectReport } from "@/lib/conversion/detect.ts";
import type { ReportKind } from "@/lib/conversion/detect.ts";
import { rowsToRecords } from "@/lib/conversion/records.ts";
import {
  REPORTS,
  filesFor,
  isXlsxName,
  needsAnswer,
  readyToConvert,
  reportLabel,
  toConvertInput,
} from "@/lib/reportFiles.ts";
import type { PickedFile, ReadyFile } from "@/lib/reportFiles.ts";

type Props = { onConverted: (result: ConvertResult, madeOn: Date) => void };

// Lets the browser paint "Reading…" before a long synchronous read blocks the page.
const afterPaint = () => new Promise<void>((resolve) => setTimeout(resolve, 50));

async function readPicked(file: File, id: number): Promise<PickedFile> {
  const name = file.name;
  if (!isXlsxName(name)) {
    return { id, name, status: "failed", message: "This is not an Excel (.xlsx) file." };
  }
  await afterPaint();
  try {
    const { readFirstSheet } = await import("@/lib/conversion/readSheet.ts");
    const rows = readFirstSheet(await file.arrayBuffer());
    return {
      id,
      name,
      status: "ready",
      rows,
      rowCount: rowsToRecords(rows, []).records.length,
      detected: detectReport((rows[0] ?? []).map(text)),
      chosen: null,
    };
  } catch (error) {
    const message = error instanceof Error && error.name === "ReadError" ? error.message : "This file could not be read.";
    return { id, name, status: "failed", message };
  }
}

const CHECK = (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="#007a4d"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    role="img"
    aria-label="Found"
    className="shrink-0"
  >
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const EMPTY_CIRCLE = (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="#767677"
    strokeWidth="2"
    strokeLinecap="round"
    aria-hidden="true"
    className="shrink-0"
  >
    <circle cx="12" cy="12" r="9" />
  </svg>
);

const rowBase = "flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line-soft px-6 py-4 last:border-b-0";
const smallButton =
  "rounded-lg border border-line bg-white px-3 py-1 text-base font-bold text-ink hover:border-ink-faint";

export default function UploadPanel({ onConverted }: Props) {
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [dragging, setDragging] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const nextId = useRef(1);
  const inputId = useId();

  const take = useCallback(async (list: File[]) => {
    const picked = list.map((file) => ({ file, id: nextId.current++ }));
    setFiles((current) => [
      ...current,
      ...picked.map(({ file, id }): PickedFile => ({ id, name: file.name, status: "reading" })),
    ]);
    for (const { file, id } of picked) {
      const result = await readPicked(file, id);
      setFiles((current) => current.map((entry) => (entry.id === id ? result : entry)));
    }
  }, []);

  const remove = (id: number) => setFiles((current) => current.filter((entry) => entry.id !== id));
  const choose = (id: number, kind: ReportKind) =>
    setFiles((current) => current.map((entry) => (entry.id === id && entry.status === "ready" ? { ...entry, chosen: kind } : entry)));

  const reading = files.some((entry) => entry.status === "reading");
  const ready = readyToConvert(files);
  const others = files.filter((entry) => entry.status === "failed" || entry.status === "reading" || needsAnswer(entry));

  const make = () => {
    setFailure(null);
    try {
      onConverted(convert(toConvertInput(files)), new Date());
    } catch {
      setFailure("Something went wrong while making the files. Start again, and if it happens twice, tell flowlyst.");
    }
  };

  return (
    <div>
      <div className="max-w-[680px]">
        <h1 className="text-[2rem] font-extrabold leading-[1.15] tracking-tight text-ink sm:text-[2.375rem]">
          Wellesley report parser
        </h1>
        <p className="mt-4 text-ink-soft">
          Turn your three Munis reports into the three files Budget Tracker imports: budget data, budget tracker and
          purchase orders.
        </p>
      </div>

      <label
        htmlFor={inputId}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void take(Array.from(event.dataTransfer.files));
        }}
        className={`mt-10 flex cursor-pointer flex-col items-center gap-3 rounded-2xl border-2 border-dashed p-10 text-center transition-colors has-[input:focus-visible]:border-brand has-[input:focus-visible]:bg-brand-tint ${
          dragging ? "border-brand bg-brand-tint" : "border-line bg-white hover:border-ink-faint"
        }`}
      >
        <input
          id={inputId}
          type="file"
          multiple
          accept=".xlsx"
          className="sr-only"
          onChange={(event) => {
            void take(Array.from(event.target.files ?? []));
            // Lets the same file be chosen twice in a row.
            event.target.value = "";
          }}
        />
        <svg
          width="40"
          height="40"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#00a568"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" y1="3" x2="12" y2="15" />
        </svg>
        <span className="text-xl font-bold">Drop all three reports here</span>
        <span className="text-base text-ink-soft">Excel files (.xlsx). We work out which report is which.</span>
        <span className="mt-2 rounded-xl border border-line bg-white px-5 py-2.5 font-bold text-ink">Choose files</span>
      </label>

      <div className="mt-6 overflow-hidden rounded-2xl border border-line">
        {REPORTS.map(({ kind, label }) => {
          const found = filesFor(files, kind);
          if (found.length === 0) {
            return (
              <div key={kind} className={`${rowBase} bg-[#fafafa]`}>
                {EMPTY_CIRCLE}
                <div className="flex-1">
                  <div className="font-bold">{label}</div>
                  <div className="text-[15px] text-ink-soft">Still needed</div>
                </div>
              </div>
            );
          }
          return <FoundRow key={kind} label={label} found={found} onRemove={remove} />;
        })}
      </div>

      {others.length > 0 && (
        <div className="mt-4 overflow-hidden rounded-2xl border border-line">
          {others.map((entry) => (
            <OtherRow key={entry.id} entry={entry} onRemove={remove} onChoose={choose} />
          ))}
        </div>
      )}

      <div className="mt-6 flex flex-col items-end gap-2">
        <button
          type="button"
          disabled={!ready}
          onClick={make}
          className={`rounded-xl px-6 py-3 font-bold ${
            ready ? "bg-brand text-white hover:bg-brand-hover" : "cursor-not-allowed bg-line text-ink-soft"
          }`}
        >
          Make the files
        </button>
        {reading && <p className="text-base text-ink-soft">Reading… a large report can take several seconds.</p>}
        {failure && (
          <p role="alert" className="text-base text-danger">
            {failure}
          </p>
        )}
      </div>

      <p className="mt-8 border-t border-line-soft pt-5 text-base text-ink-soft">
        Your reports never leave this computer. They are read in the browser, and nothing is uploaded or stored.
      </p>
    </div>
  );
}

function FoundRow({
  label,
  found,
  onRemove,
}: {
  label: string;
  found: ReadyFile[];
  onRemove: (id: number) => void;
}) {
  const twice = found.length > 1;
  return (
    <div className={rowBase}>
      {CHECK}
      <div className="min-w-0 flex-1">
        <div className="font-bold">{label}</div>
        {found.map((file) => (
          <div key={file.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px] text-ink-soft">
            <span className="min-w-0 flex-1 break-words">{file.name}</span>
            <span>{file.rowCount.toLocaleString("en-US")} rows</span>
            {twice && (
              <button type="button" onClick={() => onRemove(file.id)} className={smallButton}>
                Remove
              </button>
            )}
          </div>
        ))}
        {twice && (
          <div role="alert" className="mt-1 text-[15px] font-bold text-danger">
            Two files look like this report. Remove one.
          </div>
        )}
      </div>
    </div>
  );
}

function OtherRow({
  entry,
  onRemove,
  onChoose,
}: {
  entry: PickedFile;
  onRemove: (id: number) => void;
  onChoose: (id: number, kind: ReportKind) => void;
}) {
  const removeButton = (
    <button type="button" onClick={() => onRemove(entry.id)} className={smallButton}>
      Remove
    </button>
  );
  if (entry.status === "reading") {
    return (
      <div className={`${rowBase} bg-[#fafafa]`}>
        <div className="flex-1 break-words">Reading {entry.name}…</div>
      </div>
    );
  }
  if (entry.status === "failed") {
    return (
      <div className={rowBase}>
        <div role="alert" className="min-w-0 flex-1 break-words text-danger">
          Can&rsquo;t read {entry.name}: {entry.message}
        </div>
        {removeButton}
      </div>
    );
  }
  return (
    <div className={rowBase}>
      <div className="min-w-0 flex-1 break-words">
        <div className="font-bold">We can&rsquo;t tell which report {entry.name} is. Which one is it?</div>
        <select
          aria-label={`Which report is ${entry.name}?`}
          value=""
          onChange={(event) => onChoose(entry.id, event.target.value as ReportKind)}
          className="mt-2 rounded-lg border border-line bg-white px-3 py-2 text-base"
        >
          <option value="" disabled>
            Choose a report
          </option>
          {REPORTS.map((report) => (
            <option key={report.kind} value={report.kind}>
              {reportLabel(report.kind)}
            </option>
          ))}
        </select>
      </div>
      {removeButton}
    </div>
  );
}
