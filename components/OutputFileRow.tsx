"use client";

import { useState } from "react";
import type { OutputFile } from "@/lib/conversion/builders.ts";
import { downloadCsv } from "@/lib/download.ts";

const PREVIEW_ROWS = 20;

type Props = { file: OutputFile; title: string; blurb: string; includeHeader: boolean };

export default function OutputFileRow({ file, title, blurb, includeHeader }: Props) {
  const [open, setOpen] = useState(false);
  const rows = file.rows.slice(0, PREVIEW_ROWS);
  return (
    <div className="border-t border-line-soft first:border-t-0">
      <div className="flex flex-wrap items-center gap-4 px-6 py-5">
        <div className="min-w-[260px] flex-1 basis-80">
          <div className="text-[1.1875rem] font-bold">{title}</div>
          <div className="text-base text-ink-soft">
            {blurb} · {file.rows.length.toLocaleString("en-US")} rows
          </div>
        </div>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="text-base font-bold text-[#007a4d] underline hover:text-[#005c3a]"
        >
          {open ? "Hide preview" : "Preview"}
        </button>
        <button
          type="button"
          onClick={() => downloadCsv(file, includeHeader)}
          className="rounded-xl border border-line bg-white px-[18px] py-2.5 text-base font-bold text-ink hover:border-ink-faint"
        >
          Download .csv
        </button>
      </div>
      {open && (
        <div className="border-t border-line-soft px-6 py-4">
          <div className="max-h-96 overflow-auto rounded-xl border border-line">
            <table className="w-max min-w-full border-collapse text-[14px]">
              <thead className="sticky top-0 bg-white">
                <tr>
                  {file.header.map((name) => (
                    <th key={name} className="whitespace-nowrap border-b border-line px-3 py-2 text-left font-bold text-ink-soft">
                      {name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, r) => (
                  <tr key={r}>
                    {row.map((value, c) => (
                      <td key={c} className="whitespace-nowrap border-b border-line-soft px-3 py-2 tabular-nums">
                        {value}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[14px] text-ink-soft">
            {file.rows.length > PREVIEW_ROWS
              ? `The header and the first ${PREVIEW_ROWS} of ${file.rows.length.toLocaleString("en-US")} rows.`
              : "The header and every row."}
          </p>
        </div>
      )}
    </div>
  );
}
