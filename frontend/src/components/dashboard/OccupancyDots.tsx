"use client";

import { useState } from "react";
import { pct } from "@/lib/format";
import type { Property } from "@/lib/types";
import { PropertyTip } from "@/components/charts/Skyline";
import { tipProps } from "@/components/charts/tip";

const ATTENTION_BELOW = 90; // occupancy under this is marked in red

/**
 * Where each property's occupancy sits against the portfolio's. The scale does not start at zero,
 * which is why these are dots and not bars: a bar's length would exaggerate the differences.
 */
export default function OccupancyDots({ properties, average, focus, onFocus }: { properties: Property[]; average: number; focus: string | null; onFocus: (slug: string | null) => void }) {
  const [order, setOrder] = useState<"low" | "high" | "size">("low");
  const lowest = Math.min(...properties.map((p) => p.occupancy));
  const from = Math.min(85, Math.floor((lowest - 2) / 5) * 5);
  const at = (value: number) => `${((value - from) / (100 - from)) * 100}%`;
  const rows = [...properties].sort((a, b) => (order === "low" ? a.occupancy - b.occupancy : order === "high" ? b.occupancy - a.occupancy : b.units - a.units));
  const ticks = Array.from({ length: (100 - from) / 5 + 1 }, (_, i) => from + i * 5);

  return (
    <div>
      <div className="panel-head">
        <div>
          <h2>Occupancy by property</h2>
          <p>Against the portfolio at {pct(average)}. Select one to focus the dashboard on it.</p>
        </div>
        <div className="seg" role="group" aria-label="Order">
          <button type="button" aria-pressed={order === "low"} onClick={() => setOrder("low")}>
            Lowest
          </button>
          <button type="button" aria-pressed={order === "high"} onClick={() => setOrder("high")}>
            Highest
          </button>
          <button type="button" aria-pressed={order === "size"} onClick={() => setOrder("size")}>
            Largest
          </button>
        </div>
      </div>
      <div className="dots" style={{ padding: "8px 0 4px" }}>
        {rows.map((p) => {
          const left = Math.min(p.occupancy, average);
          const right = Math.max(p.occupancy, average);
          return (
            <button
              key={p.slug}
              type="button"
              className={`dots-row${p.occupancy < ATTENTION_BELOW ? " low" : ""}`}
              aria-pressed={focus === p.slug}
              data-dim={focus !== null && focus !== p.slug}
              onClick={() => onFocus(focus === p.slug ? null : p.slug)}
              {...tipProps(() => <PropertyTip p={p} />)}
            >
              <span className="name">{p.name}</span>
              <span className="dots-track">
                <span className="dots-ref" style={{ left: at(average) }} />
                <span className="dots-stem" style={{ left: at(left), width: `calc(${at(right)} - ${at(left)})` }} />
                <span className="dots-dot" style={{ left: at(p.occupancy) }} />
              </span>
              <span className="value">{pct(p.occupancy)}</span>
            </button>
          );
        })}
        <div className="dots-row axis" aria-hidden="true">
          <span />
          <span className="dots-track">
            {ticks.map((t) => (
              <span key={t} className="dots-tick" style={{ left: at(t) }}>
                {t}%
              </span>
            ))}
          </span>
          <span />
        </div>
      </div>
    </div>
  );
}
