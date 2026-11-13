"use client";

import { useState } from "react";
import { int, money, pct } from "@/lib/format";
import type { LedgerRow, Property, StatusKey, UnitStatus } from "@/lib/types";
import { PropertyTip } from "@/components/charts/Skyline";
import { STATUS, STATUS_ORDER, countsFrom } from "@/components/charts/status";
import { tipProps } from "@/components/charts/tip";

/** Every unit in scope as one bar, split by status, with the counts under it. */
export function StatusStrip({ status, units }: { status: UnitStatus[]; units: number }) {
  const [hover, setHover] = useState<StatusKey | null>(null);
  const counts = countsFrom(status);
  const shown = STATUS_ORDER.filter((k) => counts[k] > 0);

  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="stackbar thick" role="img" aria-label={shown.map((k) => `${STATUS[k].label}: ${counts[k]}`).join(", ")}>
        {shown.map((k) => (
          <i key={k} style={{ flex: `${counts[k]} 0 0`, background: STATUS[k].css, opacity: hover && hover !== k ? 0.25 : 1 }} />
        ))}
      </div>
      <ul className="split">
        {shown.map((k) => (
          <li key={k} onMouseEnter={() => setHover(k)} onMouseLeave={() => setHover(null)}>
            <i className="swatch" style={{ background: STATUS[k].css }} />
            <span>
              <b className="num">{int(counts[k])}</b>
              <span>
                {STATUS[k].label}, {pct(units ? (100 * counts[k]) / units : 0)}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Where the vacant units are: one bar per property, hatched for the ones already leased. */
export function VacantBars({ properties, onFocus }: { properties: Property[]; onFocus?: (slug: string) => void }) {
  const vacant = [...properties].filter((p) => p.vacant > 0).sort((a, b) => b.vacant - a.vacant);
  const most = Math.max(...vacant.map((p) => p.vacant), 1);
  if (!vacant.length) return <div className="empty">No unit is vacant.</div>;

  return (
    <div className="barlist roomy" style={{ ["--label" as string]: "200px" }}>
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
  );
}

/** One property's ledgers, as the availability report lists them. */
export function LedgerTable({ ledgers }: { ledgers: LedgerRow[] }) {
  return (
    <div className="table-wrap">
      <table className="table">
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
  );
}
