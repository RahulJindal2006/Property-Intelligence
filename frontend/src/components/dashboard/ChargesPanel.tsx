"use client";

import { useState } from "react";
import { int, money, moneyShort, pct } from "@/lib/format";
import type { Revenue } from "@/lib/types";
import BarList from "@/components/charts/BarList";
import { TipRow } from "@/components/charts/tip";
import Icon from "@/components/ui/Icon";
import { Source } from "@/components/ui/Stat";

/**
 * What the rent rolls bill each month. Base rent dwarfs everything else, so it is stated as a share,
 * and the chart below it is given to the other codes, with credits running left in red.
 */
export default function ChargesPanel({ revenue, sql, compact, title }: { revenue: Revenue; sql?: string; compact?: boolean; /** A heading, where the panel sits among others. */ title?: string }) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const [all, setAll] = useState(false);
  const rent = revenue.lines.find((l) => l.charge_code === "RENT");
  const others = revenue.lines.filter((l) => l.charge_code !== "RENT").sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
  const limit = compact ? 5 : 8;
  const shown = all ? others : others.slice(0, limit);
  const share = (amount: number) => (revenue.gross ? (100 * amount) / revenue.gross : 0);

  return (
    <div className={`view${compact ? " compact" : ""}`}>
      {title ? <h3 className="t-h3">{title}</h3> : null}
      <div className="view-head">
        <p className="view-lede">
          <span>
            <b>{moneyShort(revenue.net)}</b> billed a month, after {money(Math.abs(revenue.credits))} of credits
          </span>
          {sql ? <Source sql={sql} what="net charges" /> : null}
        </p>
        <div className="seg" role="group" aria-label="View">
          <button type="button" aria-pressed={view === "chart"} onClick={() => setView("chart")}>
            <Icon name="chart" size={14} />
            Chart
          </button>
          <button type="button" aria-pressed={view === "table"} onClick={() => setView("table")}>
            <Icon name="table" size={14} />
            Table
          </button>
        </div>
      </div>

      {view === "chart" ? (
        <>
          {rent ? (
            <div className="stack" style={{ gap: 8 }}>
              <div className="stackbar" role="img" aria-label={`Base rent is ${pct(share(rent.amount))} of gross charges`}>
                <i style={{ flex: `${rent.amount} 0 0`, background: "var(--series)" }} />
                <i style={{ flex: `${Math.max(revenue.gross - rent.amount, 0)} 0 0`, background: "var(--series)", opacity: 0.35 }} />
              </div>
              <div className="t-small dim">
                <b style={{ color: "var(--fg)" }}>{pct(share(rent.amount))}</b> of it is base rent. The rest, by charge code:
              </div>
            </div>
          ) : null}
          <div className="stack" style={{ gap: 12 }}>
            <BarList
              mono
              labelWidth={92}
              items={shown.map((l) => ({
                label: l.charge_code,
                value: l.amount,
                text: money(l.amount),
                tip: (
                  <div style={{ minWidth: 170 }}>
                    <b>{l.charge_code}</b>
                    <TipRow label="A month" value={money(l.amount)} />
                    <TipRow label="Share of gross" value={l.amount > 0 ? pct(share(l.amount)) : "credit"} />
                    <TipRow label="Ledgers billing it" value={l.ledgers} />
                  </div>
                ),
              }))}
            />
            {others.length > limit ? (
              <div>
                <button type="button" className="btn btn-sm" onClick={() => setAll((v) => !v)}>
                  {all ? "Show fewer" : `Show all ${others.length} codes`}
                </button>
              </div>
            ) : null}
          </div>
        </>
      ) : (
        <div className="table-wrap" style={{ maxHeight: 460 }}>
          <table className="table">
            <thead>
              <tr>
                <th>Charge code</th>
                <th className="r">Ledgers</th>
                <th className="r">Share of gross</th>
                <th className="r">A month</th>
              </tr>
            </thead>
            <tbody>
              {revenue.lines.map((l) => (
                <tr key={l.charge_code}>
                  <td className="mono">{l.charge_code}</td>
                  <td className="r">{int(l.ledgers)}</td>
                  <td className="r mute">{l.amount > 0 ? pct(share(l.amount)) : ""}</td>
                  <td className={`r${l.amount < 0 ? " neg" : ""}`}>{money(l.amount)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3}>Net</td>
                <td className="r">{money(revenue.net)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
