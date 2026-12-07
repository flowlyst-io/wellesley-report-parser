import type { ReactNode } from "react";
import type { ConversionChecks, FundTotal } from "@/lib/conversion/convert.ts";
import { formatMoney } from "@/lib/conversion/decimal.ts";

function money(value: FundTotal["budget"]): string {
  const [whole, cents] = formatMoney(value).split(".");
  return `${whole.replace(/\B(?=(\d{3})+$)/g, ",")}.${cents}`;
}

const head = "px-4 py-2.5 text-[14px] font-bold text-ink-soft border-b border-line";
const cell = "px-4 py-2.5 border-b border-line-soft tabular-nums";

function FundRow({ total, label, bold }: { total: FundTotal; label?: string; bold?: boolean }) {
  const wrap = (content: ReactNode) => (bold ? <b>{content}</b> : content);
  return (
    <tr>
      <td className={`${cell} text-left`}>{wrap(label ?? total.fund)}</td>
      <td className={`${cell} text-right`}>{wrap(money(total.budget))}</td>
      <td className={`${cell} text-right`}>{wrap(money(total.actual))}</td>
      <td className={`${cell} text-right`}>{wrap(money(total.encumbrance))}</td>
      <td className={`${cell} text-right`}>{wrap(total.accounts.toLocaleString("en-US"))}</td>
    </tr>
  );
}

function CheckRow({ tone, title, children }: { tone: "ok" | "info"; title: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 border-t border-line-soft py-3.5">
      <div className="pt-[3px]">
        {tone === "ok" ? (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#007a4d" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        ) : (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#5f5aa2" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <line x1="12" y1="8" x2="12" y2="13" />
            <line x1="12" y1="16.5" x2="12" y2="16.5" />
          </svg>
        )}
      </div>
      <div>
        <div className="font-bold">{title}</div>
        <div className="text-base text-ink-soft">{children}</div>
      </div>
    </div>
  );
}

export default function ChecksPanel({ checks }: { checks: ConversionChecks }) {
  const { poLinesLeftOut: left, capitalSwitched: capital } = checks;
  return (
    <section className="mt-8 rounded-2xl border border-line p-6">
      <h2 className="mb-3 text-[1.375rem] font-extrabold">Checks</h2>
      <div className="mb-1 font-bold">Totals per fund (budget tracker file)</div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-base">
          <thead>
            <tr>
              <th className={`${head} text-left`}>Fund</th>
              <th className={`${head} text-right`}>Budget</th>
              <th className={`${head} text-right`}>Actual</th>
              <th className={`${head} text-right`}>Encumbrance</th>
              <th className={`${head} text-right`}>Accounts</th>
            </tr>
          </thead>
          <tbody>
            {checks.fundTotals.map((total) => (
              <FundRow key={total.fund} total={total} />
            ))}
            <FundRow total={checks.allFunds} label="All funds" bold />
          </tbody>
        </table>
      </div>
      <div className="mt-4">
        <CheckRow tone="ok" title="No duplicate account codes">
          Budget data and budget tracker each have one row per account code.
        </CheckRow>
        <CheckRow
          tone="info"
          title={left === 0 ? "No purchase-order lines left out" : `${left.toLocaleString("en-US")} purchase-order ${left === 1 ? "line" : "lines"} left out`}
        >
          Their org is not a school org in the Account Inquiry (town-wide lines).
        </CheckRow>
        <CheckRow
          tone="info"
          title={
            capital === 0
              ? "No capital-project accounts needed this year's figures from the Account Inquiry"
              : `${capital.toLocaleString("en-US")} capital-project ${capital === 1 ? "account uses" : "accounts use"} this year's figures from the Account Inquiry`
          }
        >
          The YTD report shows life-to-date figures for these, so this year&rsquo;s numbers come from the Account Inquiry
          instead.
        </CheckRow>
      </div>
    </section>
  );
}
