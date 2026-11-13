"use client";

import { useMemo, useState } from "react";
import { getDashboard, getPropertiesOverview } from "@/lib/api";
import { download, toCsv } from "@/lib/csv";
import { int, longDate, money, moneyShort, pct } from "@/lib/format";
import type { DashboardData, PropertiesData, Property } from "@/lib/types";
import { openProperty } from "@/lib/ui";
import { useLoad } from "@/hooks/useClient";
import Icon from "@/components/ui/Icon";
import Stat from "@/components/ui/Stat";
import { LoadingPage, Unreachable } from "@/components/ui/State";

type Key = "name" | "units" | "occupancy" | "vacant" | "on_notice" | "avg_rent" | "net_charges" | "balance_owed" | "expiring" | "applicants";
const COLUMNS: { key: Key; label: string; title?: string }[] = [
  { key: "name", label: "Property" },
  { key: "units", label: "Units" },
  { key: "occupancy", label: "Occupied" },
  { key: "vacant", label: "Vacant" },
  { key: "on_notice", label: "On notice" },
  { key: "avg_rent", label: "Average rent" },
  { key: "net_charges", label: "Billed a month", title: "Net scheduled charges" },
  { key: "balance_owed", label: "Owed", title: "Balances residents owe" },
  { key: "expiring", label: "Leases ending", title: "Within 90 days of the report" },
  { key: "applicants", label: "Applicants" },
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
      <div className="section-head" style={{ alignItems: "center" }}>
        <div>
          <h1 className="t-page">Properties</h1>
          <p>One row per property, added up from its ledgers&apos; unit counts. Select a row for its details. As of {longDate(data.as_of)}.</p>
        </div>
        <span className="row">
          <label className="search" style={{ width: 240 }}>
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

      <div className="cells cells-4" style={{ marginBottom: 20 }}>
        <Stat label="Properties" value={int(k.properties)} note={`${k.ledgers} ledgers in the source reports`} />
        <Stat label="Units" value={int(k.units)} note={`${pct(k.occupancy)} occupied`} sql={dashboard.sources.units} />
        <Stat label="Applicants" value={int(k.applicants)} note="Future residents in the pipeline" sql={dashboard.sources.applicants} />
        <Stat label="Security deposits held" value={moneyShort(k.security_deposits)} note={money(k.security_deposits)} sql={dashboard.sources.security_deposits} />
      </div>

      <div className="panel" style={{ overflow: "hidden" }}>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                {COLUMNS.map((c) => {
                  const active = sort.key === c.key;
                  return (
                    <th key={c.key} className={c.key === "name" || c.key === "occupancy" ? undefined : "r"} aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : undefined} title={c.title}>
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
                    <span className="sub mono">{p.ledgers.join(" ")}</span>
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
                  <td className="r">
                    {p.vacant}
                    {p.vacant_rented ? <span className="sub">{p.vacant_rented} leased</span> : null}
                  </td>
                  <td className="r">{p.on_notice}</td>
                  <td className="r">{p.avg_rent ? money(p.avg_rent) : missing}</td>
                  <td className="r">{p.net_charges !== null ? money(p.net_charges) : missing}</td>
                  <td className="r">{p.balance_owed !== null ? money(p.balance_owed) : missing}</td>
                  <td className="r">{p.expiring !== null ? int(p.expiring) : missing}</td>
                  <td className="r">{p.applicants || ""}</td>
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
                  <td className="r">{int(k.vacant)}</td>
                  <td className="r">{int(k.on_notice)}</td>
                  <td className="r">{k.avg_rent ? money(k.avg_rent) : ""}</td>
                  <td className="r">{money(dashboard.revenue.net)}</td>
                  <td className="r">{money(dashboard.balances.total)}</td>
                  <td className="r">{int(dashboard.expirations.count)}</td>
                  <td className="r">{int(k.applicants)}</td>
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
        {rows.length === 0 ? <div className="empty">No property or ledger matches &ldquo;{filter}&rdquo;.</div> : null}
      </div>
      <p className="t-small mute" style={{ marginTop: 10 }}>
        &ldquo;n/a&rdquo; marks a property whose rent roll lists totals only, so its charges, balances and lease dates are not in the source reports.
      </p>

      <section className="section">
        <div className="section-head">
          <div>
            <h2 className="t-h2">The ledgers behind them</h2>
            <p>Each source report covers one ledger. Some hold no units at all. These are the raw figures from the unit availability report.</p>
          </div>
          <button type="button" className="btn" aria-expanded={ledgers} onClick={() => setLedgers((v) => !v)}>
            {ledgers ? "Hide the ledgers" : `Show all ${data.ledgers.length} ledgers`}
            <Icon name={ledgers ? "chevron-up" : "chevron-down"} size={14} />
          </button>
        </div>
        {ledgers ? (
          <div className="panel table-wrap">
            <table className="table table-compact">
              <thead>
                <tr>
                  <th>Ledger</th>
                  <th>Property</th>
                  <th className="r">Units</th>
                  <th className="r">Occupied</th>
                  <th className="r">Occupancy</th>
                  <th className="r">Average rent</th>
                </tr>
              </thead>
              <tbody>
                {data.ledgers.map((l) => (
                  <tr key={l.id}>
                    <td className="mono">{l.id}</td>
                    <td>{l.property}</td>
                    <td className="r">{int(l.units)}</td>
                    <td className="r">{int(l.occupied)}</td>
                    <td className="r">{l.units ? pct(l.occupancy) : ""}</td>
                    <td className="r">{l.avg_rent ? money(l.avg_rent) : ""}</td>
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
