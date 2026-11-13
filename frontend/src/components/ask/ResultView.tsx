"use client";

import { useMemo, useState } from "react";
import { download, toCsv } from "@/lib/csv";
import { cell, heading, plural } from "@/lib/format";
import { tablesRead } from "@/lib/sql";
import type { Row } from "@/lib/types";
import BarList from "@/components/charts/BarList";
import { TipRow } from "@/components/charts/tip";
import Icon from "@/components/ui/Icon";
import ResultTable from "@/components/ui/ResultTable";

/** What kind of picture a result can make: one figure, a ranked chart, or only a table. */
function shapeOf(rows: Row[]) {
  const columns = Object.keys(rows[0] ?? {});
  const numbers = columns.filter((c) => rows.some((r) => typeof r[c] === "number") && rows.every((r) => r[c] === null || typeof r[c] === "number"));
  const labels = columns.filter((c) => !numbers.includes(c));
  return {
    columns,
    numbers,
    labels,
    single: rows.length === 1 && columns.length === 1,
    chartable: rows.length >= 2 && rows.length <= 60 && labels.length >= 1 && numbers.length >= 1,
  };
}

/** The rows a query returned, as a figure, a chart or a table, with a way to take them away as CSV. */
export default function ResultView({ rows, sql, truncated, name = "result" }: { rows: Row[]; sql?: string; truncated?: boolean; name?: string }) {
  const shape = useMemo(() => shapeOf(rows), [rows]);
  const [view, setView] = useState<"chart" | "table">(shape.chartable && shape.labels.length === 1 && rows.length <= 20 ? "chart" : "table");
  const [measure, setMeasure] = useState(shape.numbers[shape.numbers.length - 1]);

  if (shape.single) {
    const column = shape.columns[0];
    return (
      <div className="run-number">
        <b>{cell(rows[0][column], column) || "None"}</b>
        <span className="mute">{heading(column)}</span>
      </div>
    );
  }

  const tables = sql ? tablesRead(sql) : [];
  return (
    <div className="panel">
      <div className="run-bar">
        <div className="row wrap">
          {shape.chartable ? (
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
          ) : null}
          {view === "chart" && shape.numbers.length > 1 ? (
            <div className="seg" role="group" aria-label="Measure">
              {shape.numbers.slice(0, 4).map((c) => (
                <button key={c} type="button" aria-pressed={measure === c} onClick={() => setMeasure(c)}>
                  {heading(c)}
                </button>
              ))}
            </div>
          ) : null}
          <span className="t-meta">
            {plural(rows.length, "row")}
            {truncated ? ", cut at the limit" : ""}
            {tables.length ? (
              <>
                {" "}
                from <span className="mono">{tables.join(", ")}</span>
              </>
            ) : null}
          </span>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => download(`${name}.csv`, toCsv(rows))}>
          <Icon name="download" size={14} />
          CSV
        </button>
      </div>
      {view === "chart" && shape.chartable ? (
        <div className="panel-body">
          <BarList
            labelWidth={220}
            full={/pct|occupancy|percent/i.test(measure) ? 100 : undefined}
            items={rows
              .filter((r) => typeof r[measure] === "number")
              .map((r, i) => {
                const label = shape.labels.map((c) => cell(r[c], c)).filter(Boolean).join(", ") || `Row ${i + 1}`;
                return {
                  label,
                  value: r[measure] as number,
                  text: cell(r[measure], measure),
                  tip: (
                    <div style={{ minWidth: 170 }}>
                      <b>{label}</b>
                      {shape.numbers.map((c) => (
                        <TipRow key={c} label={heading(c)} value={cell(r[c], c)} />
                      ))}
                    </div>
                  ),
                };
              })}
          />
        </div>
      ) : (
        <ResultTable rows={rows} />
      )}
    </div>
  );
}
