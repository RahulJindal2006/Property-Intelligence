"use client";

import { useState } from "react";
import { int, money, pct } from "@/lib/format";
import type { LedgerRow, Property, StatusKey, UnitStatus } from "@/lib/types";
import { PropertyTip } from "@/components/charts/Skyline";
import { STATUS, STATUS_ORDER, countsFrom } from "@/components/charts/status";
import { tipProps } from "@/components/charts/tip";

/**
 * Every unit in scope, split by status: one bar, and the same split as a table.
 * Below it, where the vacant units are (for the portfolio) or how the ledgers compare (for one property).
 */
export default function StatusPanel({
  status,
  units,
  properties,
  ledgers,
  onFocus,
}: {
  status: UnitStatus[];
  units: number;
  properties?: Property[];
  ledgers?: LedgerRow[];
  onFocus?: (slug: string) => void;
}) {
  const [hover, setHover] = useState<StatusKey | null>(null);
  const counts = countsFrom(status);
  const shown = STATUS_ORDER.filter((k) => counts[k] > 0);
  const vacant = properties ? [...properties].filter((p) => p.vacant > 0).sort((a, b) => b.vacant - a.vacant) : [];
  const most = Math.max(...vacant.map((p) => p.vacant), 1);

  return (
    <div>
      <div className="panel-head">
        <div>
          <h2>Units by status</h2>
          <p>Hatching marks a unit about to change hands.</p>
        </div>
        <span className="t-meta num">{int(units)} units</span>
      </div>
      <div className="panel-body stack" style={{ gap: 14 }}>
        <div className="stackbar thick" role="img" aria-label={shown.map((k) => `${STATUS[k].label}: ${counts[k]}`).join(", ")}>
          {shown.map((k) => (
            <i key={k} style={{ flex: `${counts[k]} 0 0`, background: STATUS[k].css, opacity: hover && hover !== k ? 0.25 : 1 }} />
          ))}
        </div>
        <table className="table table-compact" style={{ margin: "0 -16px", width: "calc(100% + 32px)" }}>
          <tbody>
            {STATUS_ORDER.map((k) => (
              <tr key={k} onMouseEnter={() => setHover(k)} onMouseLeave={() => setHover(null)}>
                <td>
                  <span className="row">
                    <i className="swatch" style={{ background: STATUS[k].css }} />
                    {STATUS[k].label}
                  </span>
                </td>
                <td className="r">{int(counts[k])}</td>
                <td className="r mute" style={{ width: 70 }}>
                  {pct(units ? (100 * counts[k]) / units : 0)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {vacant.length ? (
          <div className="stack" style={{ gap: 8, paddingTop: 14, borderTop: "1px solid var(--line)" }}>
            <div className="t-meta">Where the vacant units are</div>
            <div className="barlist" style={{ ["--label" as string]: "160px" }}>
              {vacant.map((p) => (
                <button key={p.slug} type="button" className="barlist-row" onClick={() => onFocus?.(p.slug)} {...tipProps(() => <PropertyTip p={p} />)}>
                  <span className="name">{p.name}</span>
                  <span className="stackbar" style={{ height: 10, width: `${(p.vacant / most) * 100}%` }}>
                    {p.vacant_unrented ? <i style={{ flex: `${p.vacant_unrented} 0 0`, background: STATUS.vacant_unrented.css }} /> : null}
                    {p.vacant_rented ? <i style={{ flex: `${p.vacant_rented} 0 0`, background: STATUS.vacant_rented.css }} /> : null}
                  </span>
                  <span className="value">
                    {p.vacant}
                    {p.vacant_rented ? <span className="mute"> ({p.vacant_rented} leased)</span> : null}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {ledgers && ledgers.length ? (
          <div className="stack" style={{ gap: 4, paddingTop: 14, borderTop: "1px solid var(--line)" }}>
            <div className="t-meta">Its ledgers, as the availability report lists them</div>
            <table className="table table-compact" style={{ margin: "0 -16px", width: "calc(100% + 32px)" }}>
              <thead>
                <tr>
                  <th>Ledger</th>
                  <th className="r">Units</th>
                  <th className="r">Occupied</th>
                  <th className="r">Vacant</th>
                  <th className="r">Average rent</th>
                </tr>
              </thead>
              <tbody>
                {ledgers.map((l) => (
                  <tr key={l.id}>
                    <td className="mono">{l.id}</td>
                    <td className="r">{int(l.units)}</td>
                    <td className="r">{l.units ? pct(l.occupancy) : ""}</td>
                    <td className="r">{l.units ? l.vacant : ""}</td>
                    <td className="r">{l.avg_rent ? money(l.avg_rent) : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    </div>
  );
}
