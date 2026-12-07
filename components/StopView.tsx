"use client";

import { useState } from "react";
import type { StopResult } from "@/lib/conversion/convert.ts";
import { describeStop, stopAsTsv } from "@/lib/stopText.ts";

type Props = { stop: StopResult; onRestart: () => void };

export default function StopView({ stop, onRestart }: Props) {
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const text = describeStop(stop);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(stopAsTsv(text));
      setCopied("yes");
    } catch {
      setCopied("no");
    }
  };

  return (
    <div>
      <h1 className="text-[2rem] font-extrabold leading-tight">These reports can&rsquo;t be turned into files yet</h1>
      <p className="mt-2 text-ink-soft">
        {text.subtitle}{" "}
        <button type="button" onClick={onRestart} className="text-[#007a4d] underline hover:text-[#005c3a]">
          Start again
        </button>
      </p>

      <section role="alert" className="mt-8 rounded-2xl border border-[#e5b4b0] bg-danger-tint p-6">
        <div className="flex items-start gap-3">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#b02a21" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-[3px] flex-none">
            <circle cx="12" cy="12" r="9" />
            <line x1="12" y1="8" x2="12" y2="13" />
            <line x1="12" y1="16.5" x2="12" y2="16.5" />
          </svg>
          <div>
            <h2 className="text-[1.375rem] font-extrabold text-ink">{text.title}</h2>
            <p className="mt-1.5 text-base text-ink">{text.sentence}</p>
          </div>
        </div>
        <div className="mt-4 overflow-x-auto rounded-xl border border-[#e5b4b0] bg-white">
          <table className="w-full border-collapse text-[15px]">
            <thead>
              <tr>
                {text.columns.map((name, c) => (
                  <th
                    key={name}
                    className={`border-b border-line-soft px-4 py-2.5 font-bold text-ink-soft ${c === text.columns.length - 1 && stop.kind === "duplicate-codes" ? "text-right" : "text-left"}`}
                  >
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {text.rows.map((row, r) => (
                <tr key={r} className="last:[&>td]:border-b-0">
                  {row.map((value, c) => (
                    <td
                      key={c}
                      className={`whitespace-pre-line break-words border-b border-line-soft px-4 py-2.5 ${text.monospace.includes(c) ? "font-mono" : ""} ${c === row.length - 1 && stop.kind === "duplicate-codes" ? "text-right" : ""}`}
                    >
                      {value}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={copy}
            className="rounded-xl border border-line bg-white px-[18px] py-2.5 text-base font-bold text-ink hover:border-ink-faint"
          >
            Copy the list
          </button>
          <span role="status" className="text-base text-ink-soft">
            {copied === "yes" && "Copied."}
            {copied === "no" && "This browser would not let us copy. Select the table and copy it by hand."}
          </span>
        </div>
      </section>
    </div>
  );
}
