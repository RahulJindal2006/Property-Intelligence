"use client";

import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Rectangle, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { daysBetween, int, longDate, plural, shortDate } from "@/lib/format";
import type { Expirations } from "@/lib/types";
import { Source } from "@/components/ui/Stat";

const HORIZONS = [30, 60, 90, 180, 365];

/** Axis marks on round numbers, up to just past the tallest bar. */
function roundTicks(max: number): number[] {
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find((s) => max / s <= 5) ?? 2000;
  const top = Math.max(1, Math.ceil(max / step)) * step;
  return Array.from({ length: top / step + 1 }, (_, i) => i * step);
}

/**
 * Lease end dates for the year after the report. The control sets how far ahead to look;
 * selecting a month's bar lists that month's leases instead.
 */
export default function ExpiryPanel({ expirations, asOf, names, sql, compact }: { expirations: Expirations; asOf: string; /** Ledger id to property name. Left out when every row is the same property: the ledger is shown instead. */ names?: Record<string, string>; sql?: string; compact?: boolean }) {
  const [horizon, setHorizon] = useState(90);
  const [month, setMonth] = useState<string | null>(null);
  const [shown, setShown] = useState(compact ? 5 : 8);

  const leases = useMemo(() => expirations.leases.map(([name, unit, ledger, date]) => ({ name, unit, ledger, date, days: daysBetween(asOf, date) })), [expirations, asOf]);
  const listed = month ? leases.filter((l) => l.date.startsWith(month)) : leases.filter((l) => l.days <= horizon);
  const monthLabel = month ? expirations.by_month.find((m) => m.month === month)?.label : null;
  const ticks = roundTicks(Math.max(...expirations.by_month.map((m) => m.leases), 1));
  // a month is "in view" when any of it falls inside the horizon
  const inView = (m: string) => (month ? m === month : daysBetween(asOf, `${m}-01`) <= horizon);

  return (
    <div>
      <div className="panel-head">
        <div>
          <h2>Lease expirations</h2>
          <p>
            <b style={{ color: "var(--fg)" }}>{plural(listed.length, "lease")}</b> {listed.length === 1 ? "ends" : "end"} {month ? `in ${monthLabel}` : `within ${horizon} days of ${longDate(asOf)}`}
          </p>
        </div>
        <span className="row wrap">
          {sql ? <Source sql={sql} what="leases ending in 90 days" /> : null}
          {month ? (
            <button type="button" className="btn btn-sm" onClick={() => setMonth(null)}>
              {monthLabel} only. Clear
            </button>
          ) : (
            <div className="seg" role="group" aria-label="How far ahead">
              {HORIZONS.map((h) => (
                <button key={h} type="button" aria-pressed={horizon === h} onClick={() => { setHorizon(h); setShown(compact ? 5 : 8); }}>
                  {h === 365 ? "1 year" : `${h} days`}
                </button>
              ))}
            </div>
          )}
        </span>
      </div>
      <div className={compact ? "stack" : "cells cells-7-5"} style={compact ? { gap: 0 } : { border: 0, borderRadius: 0 }}>
        <div style={{ padding: "16px 12px 8px 4px" }}>
          <ResponsiveContainer width="100%" height={compact ? 170 : 290}>
            <BarChart data={expirations.by_month} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "var(--line-strong)" }} tickFormatter={(v: string) => v.slice(0, 3)} interval={0} />
              <YAxis tickLine={false} axisLine={false} width={40} ticks={ticks} domain={[0, ticks[ticks.length - 1]]} />
              <Tooltip
                cursor={{ fill: "var(--bg-muted)" }}
                isAnimationActive={false}
                content={({ active, payload }) => {
                  const m = active && payload?.length ? (payload[0].payload as Expirations["by_month"][number]) : null;
                  return m ? (
                    <div className="tip inline">
                      <b>{m.label}</b>
                      <div>{plural(m.leases, "lease")} ending</div>
                    </div>
                  ) : null;
                }}
              />
              <Bar
                dataKey="leases"
                maxBarSize={40}
                animationDuration={500}
                onClick={(bar) => {
                  const picked = (bar as unknown as { payload: Expirations["by_month"][number] }).payload.month;
                  setMonth(month === picked ? null : picked);
                  setShown(compact ? 5 : 8);
                }}
                shape={(props: unknown) => {
                  const p = props as { x: number; y: number; width: number; height: number; payload: Expirations["by_month"][number] };
                  return <Rectangle x={p.x} y={p.y} width={p.width} height={p.height} radius={[4, 4, 0, 0]} fill="var(--series)" fillOpacity={inView(p.payload.month) ? 1 : 0.28} />;
                }}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div style={{ minWidth: 0 }}>
          {listed.length ? (
            <>
              <div className="table-wrap">
                <table className="table table-compact">
                  <thead>
                    <tr>
                      <th>Resident</th>
                      <th className="tiny-hide">Unit</th>
                      {compact ? null : <th>{names ? "Property" : "Ledger"}</th>}
                      <th className="r">Ends</th>
                      <th className="r tiny-hide">In</th>
                    </tr>
                  </thead>
                  <tbody>
                    {listed.slice(0, shown).map((l, i) => (
                      <tr key={`${l.ledger}-${l.unit}-${l.name}-${i}`}>
                        <td className="nowrap">
                          {l.name}
                          <span className="sub mono tiny-show">{l.unit}</span>
                        </td>
                        <td className="mono nowrap tiny-hide">{l.unit}</td>
                        {compact ? null : names ? <td className="dim">{names[l.ledger] ?? l.ledger}</td> : <td className="mono dim">{l.ledger}</td>}
                        <td className="r nowrap">{shortDate(l.date)}</td>
                        <td className="r mute nowrap tiny-hide">{l.days === 0 ? "today" : `${int(l.days)} d`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {listed.length > shown ? (
                <div className="panel-foot">
                  <span>
                    Showing {shown} of {int(listed.length)}, soonest first
                  </span>
                  <button type="button" className="btn btn-sm" onClick={() => setShown((n) => n + 25)}>
                    Show 25 more
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            <div className="empty">No lease ends in this period.</div>
          )}
        </div>
      </div>
    </div>
  );
}
