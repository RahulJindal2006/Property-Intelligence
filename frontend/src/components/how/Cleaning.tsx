"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { int, plural } from "@/lib/format";
import type { PipelineData, PipelineSample, RawRow, Row } from "@/lib/types";

/** The things script.py does to a report. Each can be lit up in both tables. */
type Mark = "dropped" | "names" | "filled" | "zeroed" | "dates" | "added";
const MARKS: { key: Mark; label: string; unit: "row" | "cell" }[] = [
  { key: "dropped", label: "dropped", unit: "row" },
  { key: "names", label: "made column names", unit: "row" },
  { key: "filled", label: "filled down", unit: "cell" },
  { key: "zeroed", label: "set to zero", unit: "cell" },
  { key: "dates", label: "rewritten as a date", unit: "cell" },
  { key: "added", label: "added from the title", unit: "cell" },
];

// What script.py does, column by column (clean_rent_roll and load_to_database).
const FILLED_DOWN = new Set(["Unit", "Unit_Type", "Sq_Ft", "Resident_ID", "Name"]);
const ZEROED = new Set(["Sq_Ft", "Market_Rent", "Amount", "Balance"]);
const DATES = new Set(["Move_In", "Lease_Expiration", "Move_Out"]);
const NUMERIC = /^-?[\d,]+(\.\d+)?$/;

const WHY: Record<string, Partial<Record<RawRow["kind"], string>>> = {
  residents: {
    title: "Part of the title block. The ledger, property name and report date are read from it, then the lines are dropped.",
    header: "Column headings, split over two rows. They become the table's column names.",
    section: "A section label, not data. Dropped.",
    total: "A total the database can add up itself. Dropped.",
    blank: "A spacer line. Dropped.",
    resident: "A resident's first line: their own details and their first charge.",
    charge: "Another charge for the resident above. The unit and resident are filled in from that line.",
  },
  charges: {
    title: "The block's title. Dropped.",
    header: "Column headings. They become the table's column names.",
    charge: "One charge code's total for this ledger. Kept as it is.",
    total: "The grand total. The database can add it up. Dropped.",
  },
};

interface Line {
  raw: RawRow;
  kept: boolean;
  /** The clean row of the resident line this charge line takes its unit and resident from. */
  parent: number | null;
  marks: string[][];
  /** Whether every cell after the first is empty, as in a title that runs across the sheet. */
  banner: boolean;
}

function prepare(sample: PipelineSample) {
  const columns = Object.keys(sample.clean[0] ?? {});
  const width = sample.raw[0]?.cells.length ?? 0;
  let parent: number | null = null;
  const lines: Line[] = sample.raw.map((raw) => {
    if (raw.kind === "resident") parent = raw.becomes;
    const dropped = raw.becomes === null && raw.kind !== "header";
    const marks = raw.cells.map((text, j) => {
      const m: string[] = [];
      if (dropped) m.push("dropped");
      if (raw.kind === "header") m.push("names");
      if (raw.kind === "resident" && FILLED_DOWN.has(columns[j])) m.push("filled");
      if (raw.kind === "resident" && DATES.has(columns[j]) && text) m.push("dates");
      if (raw.kind === "title" && (/\(\w+\)$/.test(text) || /^As Of/.test(text))) m.push("added");
      return m;
    });
    return { raw, kept: raw.becomes !== null, parent: raw.kind === "charge" ? parent : null, marks, banner: raw.cells.length > 2 && raw.cells.slice(1).every((c) => !c) };
  });

  const source = new Map(lines.filter((l) => l.kept).map((l) => [l.raw.becomes as number, l.raw]));
  const cleanMarks = sample.clean.map((row, i) =>
    columns.map((column, j) => {
      const m: string[] = [];
      const from = source.get(i)?.cells[j];
      if (j >= width) m.push("added");
      else if (from === "" && row[column] !== null) m.push(FILLED_DOWN.has(column) ? "filled" : ZEROED.has(column) ? "zeroed" : "");
      if (DATES.has(column) && row[column] !== null) m.push("dates");
      return m.filter(Boolean);
    })
  );

  const count = (key: Mark) => {
    const unit = MARKS.find((m) => m.key === key)?.unit;
    if (unit === "row") return lines.filter((l) => l.marks[0]?.includes(key)).length;
    return cleanMarks.flat().filter((m) => m.includes(key)).length;
  };
  return { columns, lines, cleanMarks, counts: Object.fromEntries(MARKS.map((m) => [m.key, count(m.key)])) as Record<Mark, number> };
}

const value = (v: Row[string]) => (v === null || v === undefined ? <span className="null">NULL</span> : String(v));

/**
 * One slice of a real report beside the rows it becomes. Pointing at a row on either side lights its
 * counterpart, and each thing the script does can be lit up across both.
 */
export default function Cleaning({ sample }: { sample: NonNullable<PipelineData["sample"]> }) {
  const [key, setKey] = useState(sample.samples[0].key);
  const [at, setAt] = useState<number | null>(null); // position in the raw rows
  const [show, setShow] = useState<Mark | null>(null);
  const current = sample.samples.find((s) => s.key === key) ?? sample.samples[0];
  const { columns, lines, cleanMarks, counts } = useMemo(() => prepare(current), [current]);

  const pointed = at === null ? null : lines[at];
  const cleanAt = pointed?.raw.becomes ?? null;
  const first = lines[0]?.raw.row ?? 1;
  const last = lines[lines.length - 1]?.raw.row ?? 1;
  const why = pointed ? WHY[current.key]?.[pointed.raw.kind] ?? "" : "";

  // The tables are wider than the page. When something is lit up, slide each one to where it is.
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!show || !root.current) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const wrap of root.current.querySelectorAll<HTMLElement>(".table-wrap")) {
      const cell = wrap.querySelector<HTMLElement>(`td[data-marks~="${show}"]`);
      if (!cell) continue;
      const hidden = cell.offsetLeft < wrap.scrollLeft + 40 || cell.offsetLeft + cell.offsetWidth > wrap.scrollLeft + wrap.clientWidth - 130;
      if (hidden) wrap.scrollTo({ left: Math.max(0, cell.offsetLeft - 80), behavior: calm ? "auto" : "smooth" });
    }
  }, [show, key]);

  const choose = (next: string) => {
    setKey(next);
    setAt(null);
    setShow(null);
  };

  return (
    <div className="cleaning stack" style={{ gap: 12 }} data-show={show ?? undefined} ref={root}>
      <div className="row-between wrap">
        <div className="seg" role="group" aria-label="Part of the report">
          {sample.samples.map((s) => (
            <button key={s.key} type="button" aria-pressed={s.key === current.key} onClick={() => choose(s.key)}>
              {s.label}
            </button>
          ))}
        </div>
        <span className="t-meta">
          {plural(lines.length, "sheet row")} in, {plural(current.clean.length, "table row")} out
        </span>
      </div>

      <div className="panel" style={{ overflow: "hidden" }}>
        <div className="panel-head">
          <h3>The report, as exported</h3>
          <p>
            <span className="mono">{sample.report}</span>, rows {int(first)} to {int(last)} of {int(sample.sheet_rows)}
          </p>
        </div>
        <div className="table-wrap" onPointerLeave={() => setAt(null)}>
          <table className="sheet">
            <tbody>
              {lines.map((line, i) => {
                const { raw } = line;
                const on = at === i;
                const lends = pointed?.parent !== null && pointed?.parent !== undefined && raw.becomes === pointed.parent && raw.kind === "resident";
                return (
                  <tr key={raw.row} data-kept={line.kept} data-on={on} data-from={lends} onPointerEnter={() => setAt(i)} onClick={() => setAt(i)}>
                    <td className="gutter">{raw.row}</td>
                    {line.banner ? (
                      <td colSpan={raw.cells.length} data-marks={line.marks[0].join(" ")}>
                        {raw.cells[0]}
                      </td>
                    ) : (
                      raw.cells.map((text, j) => (
                        <td key={j} className={NUMERIC.test(text) ? "r" : undefined} data-marks={line.marks[j].join(" ")}>
                          {text}
                        </td>
                      ))
                    )}
                    <td className="fate">{line.kept ? <span className="tag tag-blue">Row {(raw.becomes as number) + 1}</span> : raw.kind === "header" ? "Column names" : "Dropped"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="panel-foot" aria-live="polite">
          <span>{pointed ? `Row ${pointed.raw.row}. ${why}${pointed.kept ? ` It becomes row ${(pointed.raw.becomes as number) + 1} below.` : ""}` : "Point at a row to see what happens to it."}</span>
        </div>
      </div>

      <div className="row wrap" role="group" aria-label="What the script did. Choose one to light it up in both tables." style={{ gap: 6 }}>
        <span className="t-meta" style={{ marginRight: 4 }}>
          Light up what was
        </span>
        {MARKS.filter((m) => counts[m.key] > 0).map((m) => (
          <button key={m.key} type="button" className="btn btn-sm toggle" aria-pressed={show === m.key} onClick={() => setShow(show === m.key ? null : m.key)}>
            {m.label} <b>{int(counts[m.key])}</b>
          </button>
        ))}
      </div>

      <div className="panel" style={{ overflow: "hidden" }}>
        <div className="panel-head">
          <h3>
            The rows in <span className="mono">{current.table}</span>
          </h3>
          <p>
            {columns.length} columns, {plural(current.clean.length, "row")}
          </p>
        </div>
        <div className="table-wrap" onPointerLeave={() => setAt(null)}>
          <table className="rows">
            <thead>
              <tr>
                <th className="gutter" aria-label="Row" />
                {columns.map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {current.clean.map((row, i) => {
                const from = lines.findIndex((l) => l.raw.becomes === i);
                return (
                  <tr key={i} data-on={cleanAt === i} onPointerEnter={() => setAt(from)} onClick={() => setAt(from)}>
                    <td className="gutter">{i + 1}</td>
                    {columns.map((c, j) => (
                      <td key={c} className={typeof row[c] === "number" ? "r" : undefined} data-marks={cleanMarks[i][j].join(" ")}>
                        {value(row[c])}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
