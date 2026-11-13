"use client";

import { useState } from "react";
import { int, pct } from "@/lib/format";
import type { Property, StatusKey, UnitStatus } from "@/lib/types";
import { openProperty } from "@/lib/ui";
import { STATUS, STATUS_ORDER, countsFrom, statusCounts } from "./status";
import { TipRow, tipProps } from "./tip";
import UnitGrid, { widthFor } from "./UnitGrid";

/** A clickable key to the unit statuses. Choosing one dims the others wherever `focus` is passed on. */
export function StatusLegend({ status, focus, onFocus }: { status: UnitStatus[]; focus?: StatusKey | null; onFocus?: (key: StatusKey | null) => void }) {
  const counts = countsFrom(status);
  return (
    <div className="legend">
      {STATUS_ORDER.map((key) => {
        const body = (
          <>
            <i className="swatch" style={{ background: STATUS[key].css }} />
            {STATUS[key].label} <b>{int(counts[key])}</b>
          </>
        );
        return onFocus ? (
          <button key={key} type="button" className="legend-item" aria-pressed={focus === key} onClick={() => onFocus(focus === key ? null : key)}>
            {body}
          </button>
        ) : (
          <span key={key} className="legend-item">
            {body}
          </span>
        );
      })}
    </div>
  );
}

export function PropertyTip({ p }: { p: Property }) {
  return (
    <div style={{ minWidth: 190 }}>
      <b>{p.name}</b>
      <TipRow label="Units" value={int(p.units)} />
      <TipRow label="Occupied" value={`${int(p.occupied)} (${pct(p.occupancy)})`} swatch="var(--occ)" />
      <TipRow label="On notice" value={int(p.on_notice)} />
      <TipRow label="Vacant" value={`${p.vacant}${p.vacant ? `, ${p.vacant_rented} leased` : ""}`} swatch="var(--vac)" />
      {p.other ? <TipRow label="Model, down, not reported" value={p.other} swatch="var(--other)" /> : null}
    </div>
  );
}

/**
 * The whole portfolio as a row of buildings. Every square is one unit, filled from the ground up,
 * so vacancy shows as the top floors. Bigger properties are drawn wider, which keeps heights comparable.
 */
export default function Skyline({ properties, status }: { properties: Property[]; status: UnitStatus[] }) {
  const [order, setOrder] = useState<"size" | "occupancy">("size");
  const [focus, setFocus] = useState<StatusKey | null>(null);
  const towers = [...properties].sort((a, b) => (order === "size" ? b.units - a.units : a.occupancy - b.occupancy));

  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="row-between wrap">
        <StatusLegend status={status} focus={focus} onFocus={setFocus} />
        <div className="seg" role="group" aria-label="Order of buildings">
          <button type="button" aria-pressed={order === "size"} onClick={() => setOrder("size")}>
            Largest first
          </button>
          <button type="button" aria-pressed={order === "occupancy"} onClick={() => setOrder("occupancy")}>
            Emptiest first
          </button>
        </div>
      </div>
      <div className="scroll-x" style={{ paddingBottom: 4 }}>
        <div className="skyline" style={{ gridTemplateColumns: towers.map((p) => `${widthFor(p.units)}fr`).join(" ") }}>
          {towers.map((p) => (
            <button key={p.slug} type="button" className="tower" onClick={() => openProperty(p.slug)} aria-label={`${p.name}: ${p.units} units, ${pct(p.occupancy)} occupied. Open details.`} {...tipProps(() => <PropertyTip p={p} />)}>
              <UnitGrid counts={statusCounts(p)} across={widthFor(p.units)} focus={focus} label="" />
              <span className="tower-label">
                <b>{pct(p.occupancy)}</b>
                <span>{p.name}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
