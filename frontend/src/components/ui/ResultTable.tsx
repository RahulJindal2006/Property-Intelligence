"use client";

import { useMemo, useState } from "react";
import { cell, heading, int } from "@/lib/format";
import type { Row } from "@/lib/types";
import Icon from "./Icon";

const isNumber = (rows: Row[], column: string) => rows.some((r) => typeof r[column] === "number") && rows.every((r) => r[column] === null || typeof r[column] === "number");

/**
 * Any query result as a table. Numbers sit right, a heading sorts by its column,
 * and `bars` draws a bar beside one numeric column so the rows can be compared at a glance.
 */
export default function ResultTable({ rows, initial = 10, bars, compact }: { rows: Row[]; initial?: number; bars?: string; compact?: boolean }) {
  const [shown, setShown] = useState(initial);
  const [sort, setSort] = useState<{ column: string; dir: 1 | -1 } | null>(null);
  const columns = useMemo(() => (rows.length ? Object.keys(rows[0]) : []), [rows]);
  const numeric = useMemo(() => Object.fromEntries(columns.map((c) => [c, isNumber(rows, c)])), [rows, columns]);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const { column, dir } = sort;
    return [...rows].sort((a, b) => {
      const x = a[column];
      const y = b[column];
      if (x === null || x === undefined) return 1;
      if (y === null || y === undefined) return -1;
      return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })) * dir;
    });
  }, [rows, sort]);

  if (!rows.length) return <div className="empty">The query ran and returned no rows.</div>;

  const barMax = bars ? (/pct|occupancy|percent/i.test(bars) ? 100 : Math.max(...rows.map((r) => Math.abs(Number(r[bars]) || 0)), 1)) : 0;
  const barText = bars ? Math.max(...rows.map((r) => cell(r[bars], bars).length)) : 0; // the widest figure, in characters
  const visible = sorted.slice(0, shown);

  return (
    <div>
      <div className="table-wrap">
        {/* a result with many columns keeps each cell on one line and scrolls sideways, instead of wrapping every cell */}
        <table className={`table${compact ? " table-compact" : ""}${columns.length > 6 ? " table-wide" : ""}`}>
          <thead>
            <tr>
              {columns.map((c) => {
                const active = sort?.column === c;
                return (
                  <th key={c} className={numeric[c] && c !== bars ? "r" : undefined} aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
                    <button type="button" onClick={() => setSort(active ? (sort.dir === 1 ? { column: c, dir: -1 } : null) : { column: c, dir: numeric[c] ? -1 : 1 })} title="Sort by this column">
                      {heading(c)}
                      {active ? <Icon name={sort.dir === 1 ? "arrow-up" : "arrow-down"} size={12} /> : null}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visible.map((r, i) => (
              <tr key={i}>
                {columns.map((c) => {
                  const v = r[c];
                  if (c === bars && typeof v === "number") {
                    return (
                      <td key={c}>
                        <div className={`inbar${v < 0 ? " low" : ""}`} style={{ gridTemplateColumns: `minmax(48px, 1fr) ${barText + 1}ch` }}>
                          <i>
                            <b style={{ width: `${Math.min(100, (Math.abs(v) / barMax) * 100)}%`, background: v < 0 ? undefined : "var(--series)" }} />
                          </i>
                          <span className={v < 0 ? "neg" : undefined}>{cell(v, c)}</span>
                        </div>
                      </td>
                    );
                  }
                  return (
                    <td key={c} className={numeric[c] ? `r${typeof v === "number" && v < 0 ? " neg" : ""}` : undefined}>
                      {cell(v, c)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > initial ? (
        <div className="panel-foot" style={{ borderTop: "1px solid var(--line)" }}>
          <span>
            Showing {int(visible.length)} of {int(rows.length)} rows
          </span>
          <span className="row">
            {shown < rows.length ? (
              <button type="button" className="btn btn-sm" onClick={() => setShown((n) => Math.min(rows.length, n + 25))}>
                Show 25 more
              </button>
            ) : null}
            {shown > initial ? (
              <button type="button" className="btn btn-sm" onClick={() => setShown(initial)}>
                Show fewer
              </button>
            ) : null}
          </span>
        </div>
      ) : null}
    </div>
  );
}
