"use client";

import { useMemo, useState } from "react";
import { getDashboard, getProperty } from "@/lib/api";
import { int, longDate, moneyShort, pct } from "@/lib/format";
import type { DashboardData, PropertyDetail } from "@/lib/types";
import { useStore } from "@/lib/store";
import { dashboardFocus, openProperty } from "@/lib/ui";
import { useLoad } from "@/hooks/useClient";
import BalancesPanel from "@/components/dashboard/BalancesPanel";
import ChargesPanel from "@/components/dashboard/ChargesPanel";
import ExpiryPanel from "@/components/dashboard/ExpiryPanel";
import OccupancyDots from "@/components/dashboard/OccupancyDots";
import RentScatter from "@/components/dashboard/RentScatter";
import ScopePicker from "@/components/dashboard/ScopePicker";
import { LedgerTable, StatusStrip, VacantBars } from "@/components/dashboard/StatusPanel";
import Stat from "@/components/ui/Stat";
import { LoadingPage, NoDetail, Skeleton, Unreachable } from "@/components/ui/State";

const nothing = async () => null;

// One question at a time. Each tab is a single chart with its table under it.
const TABS = [
  { key: "occupancy", label: "Occupancy" },
  { key: "charges", label: "Charges" },
  { key: "leases", label: "Leases" },
  { key: "balances", label: "Balances" },
  { key: "notes", label: "Notes" },
] as const;
type Tab = (typeof TABS)[number]["key"];

const COMPARE = [
  { key: "occupancy", label: "Occupancy", caption: (average: string) => `Each property against the portfolio's ${average}. Select one to focus on it.` },
  { key: "vacant", label: "Vacant units", caption: () => "Hatching marks a vacant unit that is already leased." },
  { key: "rent", label: "Rent", caption: () => "Average rent against occupancy. One circle per property, sized by units." },
] as const;
type Compare = (typeof COMPARE)[number]["key"];

function Dashboard({ data }: { data: DashboardData }) {
  const focus = useStore(dashboardFocus);
  const setFocus = dashboardFocus.set;
  const [tab, setTab] = useState<Tab>("occupancy");
  const [compare, setCompare] = useState<Compare>("occupancy");
  const detail = useLoad<PropertyDetail | null>(focus ? () => getProperty(focus) : nothing, focus ?? "");
  const property = focus ? data.properties.find((p) => p.slug === focus) ?? null : null;
  // the figures on screen: one property's once it has loaded, otherwise the portfolio's
  const view = property && detail ? detail : data;
  const loading = !!focus && detail === undefined;
  const hasDetail = !property || property.detail;
  const names = useMemo(() => Object.fromEntries(data.properties.flatMap((p) => p.ledgers.map((id) => [id, p.name]))), [data]);
  const tabs = TABS.filter((t) => t.key !== "notes" || !property);
  const current = tabs.some((t) => t.key === tab) ? tab : "occupancy";
  const comparing = COMPARE.find((c) => c.key === compare) ?? COMPARE[0];

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-page">{property ? property.name : "Portfolio"}</h1>
          <p>As the reports stood on {longDate(data.as_of)}</p>
        </div>
        <span className="row">
          {property ? (
            <button type="button" className="btn" onClick={() => openProperty(property.slug)}>
              Open its details
            </button>
          ) : null}
          <ScopePicker properties={data.properties} value={focus} onChange={setFocus} />
        </span>
      </div>

      <div className="figures">
        <Stat label="Occupied" value={pct(view.kpis.occupancy)} sql={view.sources.occupancy} tone={view.kpis.occupancy < 90 ? "red" : undefined} />
        <Stat label="Vacant units" value={int(view.kpis.vacant)} sql={view.sources.vacant} />
        <Stat label="Billed a month" value={hasDetail ? moneyShort(view.revenue.net) : "n/a"} sql={hasDetail ? view.sources.net_charges : undefined} />
        <Stat label="Balances owed" value={hasDetail ? moneyShort(view.balances.total) : "n/a"} sql={hasDetail ? view.sources.balances : undefined} />
      </div>

      <div className="tabs page-tabs" role="tablist" aria-label="Dashboard views">
        {tabs.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={current === t.key} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="tab-body" key={`${current}-${focus ?? "all"}`}>
        {loading ? (
          <Skeleton height={360} />
        ) : current === "occupancy" ? (
          <div className="view">
            <StatusStrip status={view.status} units={view.kpis.units} />
            <div className="view-head" style={{ marginTop: 28 }}>
              <p className="view-note">{comparing.caption(pct(data.kpis.occupancy))}</p>
              <div className="seg" role="group" aria-label="Compare properties by">
                {COMPARE.map((c) => (
                  <button key={c.key} type="button" aria-pressed={compare === c.key} onClick={() => setCompare(c.key)}>
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
            {compare === "occupancy" ? (
              <OccupancyDots properties={data.properties} average={data.kpis.occupancy} focus={focus} onFocus={setFocus} />
            ) : compare === "vacant" ? (
              <VacantBars properties={data.properties} onFocus={setFocus} />
            ) : (
              <RentScatter properties={data.properties} focus={focus} onFocus={setFocus} />
            )}
            {property && detail && detail.ledgers.length > 1 ? (
              <div className="stack" style={{ gap: 8, marginTop: 20 }}>
                <h2 className="t-h2">Its ledgers</h2>
                <LedgerTable ledgers={detail.ledgers} />
              </div>
            ) : null}
          </div>
        ) : current === "notes" ? (
          <div className="view">
            {data.coverage.without_detail.length ? (
              <p className="view-note" style={{ maxWidth: "72ch" }}>
                Charges, lease dates and balances cover {data.coverage.properties_with_detail} of {data.coverage.properties} properties ({int(data.coverage.units_with_detail)} of {int(data.coverage.units)} units). The rent rolls for{" "}
                {data.coverage.without_detail.join(", ")} list totals only.
              </p>
            ) : null}
            <ul className="notes">
              {data.checks.map((c) => (
                <li key={c.label}>
                  <b className="num">{int(c.value)}</b>
                  <span>
                    <strong>{c.label}</strong>
                    <span>{c.detail}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : !hasDetail ? (
          <NoDetail what={current === "charges" ? "its charges" : current === "leases" ? "its lease dates" : "its balances"} />
        ) : current === "charges" ? (
          <ChargesPanel revenue={view.revenue} sql={view.sources.net_charges} />
        ) : current === "leases" ? (
          <ExpiryPanel expirations={view.expirations} asOf={data.as_of} names={property ? undefined : names} sql={view.sources.expiring} />
        ) : (
          <BalancesPanel balances={view.balances} names={property ? undefined : names} sql={view.sources.balances} />
        )}
      </div>
    </>
  );
}

export default function DashboardPage() {
  const data = useLoad(getDashboard);
  if (data === undefined) return <LoadingPage />;
  if (data === null) return <Unreachable what="The dashboard" />;
  return <Dashboard data={data} />;
}
