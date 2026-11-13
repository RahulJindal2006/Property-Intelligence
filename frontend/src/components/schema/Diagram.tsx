"use client";

import { useEffect, useState } from "react";
import { plural } from "@/lib/format";
import type { SchemaData, SchemaTable } from "@/lib/types";

interface Geometry {
  /** True when the tables sit side by side; false when they are stacked on a narrow screen. */
  wide: boolean;
  /** Where the join lines leave the table the others hang off. */
  hub: { x: number; y: number };
  /** Where each line arrives. */
  spokes: { name: string; x: number; y: number }[];
}

const CORNER = 9;

/** Read where the table boxes sit, so the join lines can be drawn between them at any width. */
function measure(root: HTMLElement): Geometry | null {
  const hubBox = root.querySelector<HTMLElement>("[data-hub]")?.getBoundingClientRect();
  if (!hubBox) return null;
  const box = root.getBoundingClientRect();
  const spokes = [...root.querySelectorAll<HTMLElement>("[data-spoke]")].map((el) => {
    const r = el.getBoundingClientRect();
    return { name: el.dataset.spoke as string, x: Math.round(r.left - box.left), y: Math.round(r.top - box.top + r.height / 2) };
  });
  const wide = spokes.length > 0 && spokes[0].x > hubBox.right - box.left;
  return {
    wide,
    hub: wide ? { x: Math.round(hubBox.right - box.left), y: Math.round(hubBox.top - box.top + hubBox.height / 2) } : { x: 15, y: Math.round(hubBox.bottom - box.top) },
    spokes,
  };
}

/** A line with square turns and rounded corners, from the hub to one table. */
function joinPath(g: Geometry, to: { x: number; y: number }): string {
  const { x, y } = g.hub;
  if (!g.wide) {
    const q = Math.min(CORNER, to.x - x, to.y - y);
    return `M${x} ${y}V${to.y - q}Q${x} ${to.y} ${x + q} ${to.y}H${to.x}`;
  }
  const turn = Math.round(x + (to.x - x) / 2);
  const rise = to.y - y;
  if (Math.abs(rise) < 1) return `M${x} ${y}H${to.x}`;
  const q = Math.min(CORNER, Math.abs(rise) / 2, turn - x, to.x - turn);
  const dir = rise > 0 ? 1 : -1;
  return `M${x} ${y}H${turn - q}Q${turn} ${y} ${turn} ${y + dir * q}V${to.y - dir * q}Q${turn} ${to.y} ${turn + q} ${to.y}H${to.x}`;
}

function Node({ table, hub, pressed, matches, onPick, onHover }: { table: SchemaTable; hub?: boolean; pressed: boolean; matches: number | null; onPick: () => void; onHover: (name: string | null) => void }) {
  return (
    <button
      type="button"
      className="erd-node"
      {...(hub ? { "data-hub": "" } : { "data-spoke": table.name })}
      aria-pressed={pressed}
      onClick={onPick}
      onPointerEnter={() => onHover(table.name)}
      onPointerLeave={() => onHover(null)}
      onFocus={() => onHover(table.name)}
      onBlur={() => onHover(null)}
    >
      <span className="erd-name mono">{table.name}</span>
      <span className="erd-grain">{table.grain}</span>
      <span className="erd-meta">
        <span>{plural(table.rows, "row")}</span>
        <span>{table.fields.length} columns</span>
        {matches !== null ? <span className={`tag${matches ? " tag-blue" : ""}`}>{matches ? plural(matches, "match", "matches") : "No match"}</span> : null}
      </span>
    </button>
  );
}

/**
 * The four tables and how they join: one table has a row per ledger, and the other three hang off it.
 * Choosing a table opens it below. `matches` is how many columns of each table fit the search, when there is one.
 */
export default function Diagram({ schema, active, matches, onPick }: { schema: SchemaData; active: string; matches: Record<string, number> | null; onPick: (table: string) => void }) {
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const [geometry, setGeometry] = useState<Geometry | null>(null);
  const [hover, setHover] = useState<string | null>(null);

  const hubName = schema.relations[0]?.to ?? schema.tables[0].name;
  const hub = schema.tables.find((t) => t.name === hubName) ?? schema.tables[0];
  const spokes = schema.tables.filter((t) => t.name !== hub.name);
  const on = schema.relations[0]?.on ?? "";

  useEffect(() => {
    if (!root) return;
    const observer = new ResizeObserver(() => setGeometry(measure(root)));
    observer.observe(root);
    return () => observer.disconnect();
  }, [root]);

  const lit = (name: string) => [active, hover].some((t) => t === name || t === hub.name);
  const g = geometry;
  const firstTurn = g?.wide && g.spokes.length ? (g.spokes[0].x - g.hub.x) / 2 : 0;

  return (
    <div className="erd" ref={setRoot} style={{ ["--spokes" as string]: spokes.length }} role="group" aria-label={`How the tables join. ${spokes.map((t) => t.name).join(", ")} each join to ${hub.name} on ${on}.`}>
      {g ? (
        <svg className="erd-lines" aria-hidden="true">
          {[false, true].map((bright) =>
            g.spokes
              .filter((s) => lit(s.name) === bright)
              .map((s) => (
                <g key={s.name} data-on={bright}>
                  <path d={joinPath(g, s)} />
                  {/* many rows on this side */}
                  <path d={`M${s.x - 9} ${s.y}L${s.x} ${s.y - 5}M${s.x - 9} ${s.y}L${s.x} ${s.y + 5}`} />
                </g>
              ))
          )}
          {/* one row on this side */}
          <path d={g.wide ? `M${g.hub.x + 7} ${g.hub.y - 5}V${g.hub.y + 5}` : `M${g.hub.x - 5} ${g.hub.y + 7}H${g.hub.x + 5}`} data-on={lit(hub.name) || g.spokes.some((s) => lit(s.name))} />
        </svg>
      ) : null}
      {g?.wide && firstTurn >= 112 ? (
        <span className="erd-on mono" style={{ left: g.hub.x + firstTurn / 2 + 4, top: g.hub.y }}>
          {on}
        </span>
      ) : null}
      <Node table={hub} hub pressed={active === hub.name} matches={matches ? matches[hub.name] ?? 0 : null} onPick={() => onPick(hub.name)} onHover={setHover} />
      {spokes.map((t) => (
        <Node key={t.name} table={t} pressed={active === t.name} matches={matches ? matches[t.name] ?? 0 : null} onPick={() => onPick(t.name)} onHover={setHover} />
      ))}
    </div>
  );
}
