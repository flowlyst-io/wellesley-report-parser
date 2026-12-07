"use client";

import { useState } from "react";
import ChecksPanel from "@/components/ChecksPanel.tsx";
import OutputFileRow from "@/components/OutputFileRow.tsx";
import { BUDGET_DATA_FILE, BUDGET_TRACKER_FILE, PURCHASE_ORDERS_FILE } from "@/lib/conversion/builders.ts";
import type { OutputFile } from "@/lib/conversion/builders.ts";
import type { ConversionChecks } from "@/lib/conversion/convert.ts";
import { downloadZip } from "@/lib/download.ts";

type Props = { files: OutputFile[]; checks: ConversionChecks; madeOn: Date; onRestart: () => void };

const BLURBS: Record<string, { title: string; blurb: string }> = {
  [BUDGET_DATA_FILE]: { title: "Budget data", blurb: "Last year and this year, budget and actual per account" },
  [BUDGET_TRACKER_FILE]: { title: "Budget tracker", blurb: "This year's budget, actual and encumbrance per account" },
  [PURCHASE_ORDERS_FILE]: { title: "Purchase orders", blurb: "Open purchase-order lines, two rows when partly paid" },
};

export default function ResultsView({ files, checks, madeOn, onRestart }: Props) {
  const [includeHeader, setIncludeHeader] = useState(true);
  const [zipping, setZipping] = useState(false);
  const date = madeOn.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

  const zip = async () => {
    setZipping(true);
    try {
      await downloadZip(files, includeHeader);
    } finally {
      setZipping(false);
    }
  };

  return (
    <div>
      <h1 className="text-[2rem] font-extrabold leading-tight">Your files are ready</h1>
      <p className="mt-2 text-ink-soft">
        From the three reports loaded on {date}.{" "}
        <button type="button" onClick={onRestart} className="text-[#007a4d] underline hover:text-[#005c3a]">
          Start again
        </button>
      </p>

      <ChecksPanel checks={checks} />

      <section className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-2xl font-extrabold">Your three files</h2>
          <div className="flex flex-wrap items-center gap-5">
            <label className="flex items-center gap-2.5 text-base text-ink-soft">
              <input
                type="checkbox"
                checked={includeHeader}
                onChange={(event) => setIncludeHeader(event.target.checked)}
                className="h-4 w-4 accent-[#00a568]"
              />
              Include a header row
            </label>
            <button
              type="button"
              onClick={zip}
              disabled={zipping}
              className="rounded-xl bg-brand px-6 py-3 text-[1.1875rem] font-bold text-white hover:bg-brand-hover disabled:opacity-70"
            >
              Download all (.zip)
            </button>
          </div>
        </div>
        <div className="mt-4 overflow-hidden rounded-2xl border border-line">
          {files.map((file) => (
            <OutputFileRow
              key={file.name}
              file={file}
              title={BLURBS[file.name].title}
              blurb={BLURBS[file.name].blurb}
              includeHeader={includeHeader}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
