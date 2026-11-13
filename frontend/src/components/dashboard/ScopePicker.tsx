"use client";

import { useState } from "react";
import { pct } from "@/lib/format";
import type { Property } from "@/lib/types";
import Icon from "@/components/ui/Icon";
import Popover from "@/components/ui/Popover";

/** Chooses what the dashboard is about: the whole portfolio, or one property. */
export default function ScopePicker({ properties, value, onChange }: { properties: Property[]; value: string | null; onChange: (slug: string | null) => void }) {
  const [filter, setFilter] = useState("");
  const current = properties.find((p) => p.slug === value);
  const matches = [...properties].sort((a, b) => a.name.localeCompare(b.name)).filter((p) => p.name.toLowerCase().includes(filter.toLowerCase()));

  return (
    <span className="row" style={{ gap: 6 }}>
      <Popover
        width={320}
        align="end"
        trigger={(props) => (
          <button type="button" className="btn" {...props}>
            <Icon name="properties" size={15} />
            {current ? current.name : "All properties"}
            <Icon name="chevron-down" size={14} />
          </button>
        )}
      >
        {(close) => (
          <div>
            <div style={{ padding: 8, borderBottom: "1px solid var(--line)" }}>
              <label className="search">
                <Icon name="search" size={14} />
                <input className="input" style={{ height: 32, fontSize: 13 }} autoFocus value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Find a property" aria-label="Find a property" />
              </label>
            </div>
            <div style={{ maxHeight: 320, overflowY: "auto", padding: 6 }}>
              <button type="button" className="palette-item" data-active={value === null} onClick={() => { onChange(null); close(); }}>
                All properties
                <small>{properties.length} properties</small>
              </button>
              {matches.map((p) => (
                <button key={p.slug} type="button" className="palette-item" data-active={value === p.slug} onClick={() => { onChange(p.slug); close(); }}>
                  {p.name}
                  <small className="num">
                    {p.units} units, {pct(p.occupancy)}
                  </small>
                </button>
              ))}
              {matches.length === 0 ? <div className="empty">No property matches.</div> : null}
            </div>
          </div>
        )}
      </Popover>
      {current ? (
        <button type="button" className="btn btn-icon" aria-label="Back to all properties" title="Back to all properties" onClick={() => onChange(null)}>
          <Icon name="x" size={15} />
        </button>
      ) : null}
    </span>
  );
}
