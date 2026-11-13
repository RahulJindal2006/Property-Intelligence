"use client";

import { useMemo, useState } from "react";
import { getDashboard, getPropertiesOverview } from "@/lib/api";
import { download, toCsv } from "@/lib/csv";
import { int, money, pct } from "@/lib/format";
import type { DashboardData, PropertiesData, Property } from "@/lib/types";
import { openProperty } from "@/lib/ui";
import { useLoad } from "@/hooks/useClient";
import Icon from "@/components/ui/Icon";
import { LoadingPage, Unreachable } from "@/components/ui/State";

// Six columns, enough to compare the properties at a glance. Everything else about one is a click away,
// in its side panel, and all of it is in the CSV.
type Key = "name" | "units" | "occupancy" | "vacant" | "avg_rent" | "net_charges";
const COLUMNS: { key: Key; label: string; title?: string; wide?: boolean }[] = [
  { key: "name", label: "Property" },
  { key: "units", label: "Units" },
  { key: "occupancy", label: "Occupied" },
  { key: "vacant", label: "Vacant", wide: true }, // left out on a phone, where three columns are enough
  { key: "avg_rent", label: "Average rent", wide: true },
  { key: "net_charges", label: "Billed a month", title: "Net scheduled charges", wide: true },
];

const missing = <span className="mute" title="This property's rent roll lists totals only">n/a</span>;

function Properties({ data, dashboard }: { data: PropertiesData; dashboard: DashboardData }) {
  const [sort, setSort] = useState<{ key: Key; dir: 1 | -1 }>({ key: "units", dir: -1 });
  const [filter, setFilter] = useState("");
  const [ledgers, setLedgers] = useState(false);
  const k = data.kpis;

  const rows = useMemo(() => {
    const words = filter.toLowerCase().split(/\s+/).filter(Boolean);
    const value = (p: Property) => p[sort.key];
    return data.properties
      .filter((p) => words.every((w) => p.name.toLowerCase().includes(w) || p.ledgers.some((id) => id.toLowerCase().includes(w))))
      .sort((a, b) => {
        const x = value(a);
        const y = value(b);
        if (x === null) return 1; // not reported sorts last, whichever way
        if (y === null) return -1;
        return (typeof x === "string" ? x.localeCompare(String(y)) : Number(x) - Number(y)) * sort.dir;
      });
  }, [data, sort, filter]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-page">Properties</h1>
          <p>Select one to open it.</p>
        </div>
        <span className="row">
          <label className="search">
            <Icon name="search" size={14} />
            <input className="input" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Find a property or ledger" aria-label="Find a property or ledger" />
          </label>
          <button
            type="button"
            className="btn"
            onClick={() => download("properties.csv", toCsv(rows.map((p) => ({ Property: p.name, Ledgers: p.ledgers.join(" "), Units: p.units, Occupied_Pct: p.occupancy, Vacant: p.vacant, On_Notice: p.on_notice, Avg_Rent: p.avg_rent, Net_Charges: p.net_charges, Balance_Owed: p.balance_owed, Leases_Ending_90d: p.expiring, Applicants: p.applicants }))))}
          >
            <Icon name="download" size={14} />
            CSV
          </button>
        </span>
      </div>

      <div>
        <div className="table-wrap">
          <table className="table roomy">
            <thead>
              <tr>
                {COLUMNS.map((c) => {
                  const active = sort.key === c.key;
                  return (
                    <th key={c.key} className={`${c.key === "name" || c.key === "occupancy" ? "" : "r"}${c.wide ? " tiny-hide" : ""}`} aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : undefined} title={c.title}>
                      <button type="button" onClick={() => setSort({ key: c.key, dir: active ? (sort.dir === 1 ? -1 : 1) : c.key === "name" ? 1 : -1 })}>
                        {c.label}
                        {active ? <Icon name={sort.dir === 1 ? "arrow-up" : "arrow-down"} size={12} /> : null}
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.slug} className="clickable" tabIndex={0} onClick={() => openProperty(p.slug)} onKeyDown={(e) => e.key === "Enter" && openProperty(p.slug)} aria-label={`${p.name}. Open details.`}>
                  <td className="nowrap">
                    <b style={{ fontWeight: 500 }}>{p.name}</b>
                  </td>
                  <td className="r">{int(p.units)}</td>
                  <td>
                    <div className={`inbar${p.occupancy < 90 ? " low" : ""}`}>
                      <i>
                        <b style={{ width: `${p.occupancy}%` }} />
                      </i>
                      <span>{pct(p.occupancy)}</span>
                    </div>
                  </td>
                  <td className="r tiny-hide">{p.vacant}</td>
                  <td className="r tiny-hide">{p.avg_rent ? money(p.avg_rent) : missing}</td>
                  <td className="r tiny-hide">{p.net_charges !== null ? money(p.net_charges) : missing}</td>
                </tr>
              ))}
            </tbody>
            {rows.length === data.properties.length ? (
              <tfoot>
                <tr>
                  <td>Portfolio</td>
                  <td className="r">{int(k.units)}</td>
                  <td>
                    <div className="inbar">
                      <i>
                        <b style={{ width: `${k.occupancy}%` }} />
                      </i>
                      <span>{pct(k.occupancy)}</span>
                    </div>
                  </td>
                  <td className="r tiny-hide">{int(k.vacant)}</td>
                  <td className="r tiny-hide">{k.avg_rent ? money(k.avg_rent) : ""}</td>
                  <td className="r tiny-hide">{money(dashboard.revenue.net)}</td>
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
        {rows.length === 0 ? <div className="empty">No property or ledger matches &ldquo;{filter}&rdquo;.</div> : null}
      </div>
      <div className="row-between wrap" style={{ marginTop: 20 }}>
        <p className="t-small mute">{rows.some((p) => p.net_charges === null) ? "n/a: that property's rent roll lists totals only." : ""}</p>
        <button type="button" className="btn btn-sm" aria-expanded={ledgers} onClick={() => setLedgers((v) => !v)}>
          {ledgers ? "Hide the ledgers" : `Show the ${data.ledgers.length} ledgers behind them`}
          <Icon name={ledgers ? "chevron-up" : "chevron-down"} size={14} />
        </button>
      </div>

      <section style={{ marginTop: 28 }}>
        {ledgers ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Ledger</th>
                  <th>Property</th>
                  <th className="r">Units</th>
                  <th className="r tiny-hide">Occupied</th>
                  <th className="r">Occupancy</th>
                  <th className="r tiny-hide">Average rent</th>
                </tr>
              </thead>
              <tbody>
                {data.ledgers.map((l) => (
                  <tr key={l.id}>
                    <td className="mono">{l.id}</td>
                    <td>{l.property}</td>
                    <td className="r">{int(l.units)}</td>
                    <td className="r tiny-hide">{int(l.occupied)}</td>
                    <td className="r">{l.units ? pct(l.occupancy) : ""}</td>
                    <td className="r tiny-hide">{l.avg_rent ? money(l.avg_rent) : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </>
  );
}

export default function PropertiesPage() {
  const data = useLoad(getPropertiesOverview);
  const dashboard = useLoad(getDashboard);
  if (data === undefined || dashboard === undefined) return <LoadingPage rows={2} />;
  if (!data || !dashboard) return <Unreachable what="The property list" />;
  return <Properties data={data} dashboard={dashboard} />;
}
