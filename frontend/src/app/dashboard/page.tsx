"use client";

import { useMemo } from "react";
import { getDashboard, getProperty } from "@/lib/api";
import { int, longDate, money, moneyShort, pct } from "@/lib/format";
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
import StatusPanel from "@/components/dashboard/StatusPanel";
import Icon from "@/components/ui/Icon";
import Stat from "@/components/ui/Stat";
import { LoadingPage, NoDetail, Skeleton, Unreachable } from "@/components/ui/State";

const nothing = async () => null;

function Dashboard({ data }: { data: DashboardData }) {
  const focus = useStore(dashboardFocus);
  const setFocus = dashboardFocus.set;
  const detail = useLoad<PropertyDetail | null>(focus ? () => getProperty(focus) : nothing, focus ?? "");
  const property = focus ? data.properties.find((p) => p.slug === focus) ?? null : null;
  // the figures on screen: one property's once it has loaded, otherwise the portfolio's
  const view = property && detail ? detail : data;
  const loading = !!focus && detail === undefined;
  const hasDetail = !property || property.detail;
  const names = useMemo(() => Object.fromEntries(data.properties.flatMap((p) => p.ledgers.map((id) => [id, p.name]))), [data]);
  const leased = view.status.find((s) => s.key === "vacant_rented")?.units ?? 0;

  return (
    <>
      <div className="section-head" style={{ alignItems: "center" }}>
        <div>
          <h1 className="t-page">{property ? property.name : "Portfolio"}</h1>
          <p>
            {property ? `Ledgers ${property.ledgers.join(", ")}. ` : `${data.kpis.properties} properties, ${data.kpis.ledgers} ledgers. `}
            As the reports stood on {longDate(data.as_of)}.
          </p>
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

      <div className="cells cells-5">
        <Stat label="Occupancy" value={pct(view.kpis.occupancy)} note={`${int(view.kpis.occupied)} of ${int(view.kpis.units)} units`} sql={view.sources.occupancy} tone={view.kpis.occupancy < 90 ? "red" : undefined} />
        <Stat label="Vacant units" value={int(view.kpis.vacant)} note={`${leased} already leased`} sql={view.sources.vacant} />
        <Stat label="On notice" value={int(view.kpis.on_notice)} note="Occupied, resident leaving" sql={view.sources.on_notice} />
        <Stat label="Net charges a month" value={hasDetail ? moneyShort(view.revenue.net) : "Not reported"} note={hasDetail ? money(view.revenue.net) : "Rent roll lists totals only"} sql={hasDetail ? view.sources.net_charges : undefined} />
        <Stat label="Balances owed" value={hasDetail ? moneyShort(view.balances.total) : "Not reported"} note={hasDetail ? `${int(view.balances.count)} residents` : "Rent roll lists totals only"} sql={hasDetail ? view.sources.balances : undefined} />
      </div>

      {!property && data.coverage.without_detail.length ? (
        <p className="row t-small mute" style={{ marginTop: 10, alignItems: "flex-start" }}>
          <span style={{ flex: "none", marginTop: 2.5 }}>
            <Icon name="info" size={14} />
          </span>
          <span>
            Charges, lease dates and balances cover {data.coverage.properties_with_detail} of {data.coverage.properties} properties ({int(data.coverage.units_with_detail)} of {int(data.coverage.units)} units). The rent rolls for{" "}
            {data.coverage.without_detail.join(", ")} list totals only.
          </span>
        </p>
      ) : null}

      <div className="cells cells-7-5" style={{ marginTop: 20 }}>
        <OccupancyDots properties={data.properties} average={data.kpis.occupancy} focus={focus} onFocus={setFocus} />
        <RentScatter properties={data.properties} focus={focus} onFocus={setFocus} />
      </div>

      {loading ? (
        <div className="stack" style={{ marginTop: 20, gap: 20 }}>
          <Skeleton height={280} />
          <Skeleton height={320} />
        </div>
      ) : (
        <>
          <div className="cells cells-2" style={{ marginTop: 20 }}>
            <StatusPanel status={view.status} units={view.kpis.units} properties={property ? undefined : data.properties} ledgers={property && detail ? detail.ledgers : undefined} onFocus={setFocus} />
            {hasDetail ? <ChargesPanel key={focus ?? "all"} revenue={view.revenue} sql={view.sources.net_charges} /> : <div className="panel-body"><NoDetail what="its charges" /></div>}
          </div>

          {hasDetail ? (
            <>
              <div className="panel" style={{ marginTop: 20, overflow: "hidden" }}>
                <ExpiryPanel key={focus ?? "all"} expirations={view.expirations} asOf={data.as_of} names={property ? undefined : names} sql={view.sources.expiring} />
              </div>
              <div className="panel" style={{ marginTop: 20, overflow: "hidden" }}>
                <BalancesPanel key={focus ?? "all"} balances={view.balances} names={property ? undefined : names} sql={view.sources.balances} />
              </div>
            </>
          ) : (
            <div style={{ marginTop: 20 }}>
              <NoDetail what="lease dates and balances" />
            </div>
          )}
        </>
      )}

      {!property ? (
        <section className="section">
          <div className="section-head">
            <div>
              <h2 className="t-h2">Checks on the source data</h2>
              <p>Worth knowing before relying on a figure. Each count is computed from the database.</p>
            </div>
          </div>
          <div className="cells" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
            {data.checks.map((c) => (
              <div key={c.label} className="stat">
                <div className="stat-label">{c.label}</div>
                <div className="stat-value">{int(c.value)}</div>
                <div className="stat-note">{c.detail}</div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}

export default function DashboardPage() {
  const data = useLoad(getDashboard);
  if (data === undefined) return <LoadingPage />;
  if (data === null) return <Unreachable what="The dashboard" />;
  return <Dashboard data={data} />;
}
