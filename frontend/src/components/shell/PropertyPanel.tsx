"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { getDashboard, getProperty } from "@/lib/api";
import { int, money, pct } from "@/lib/format";
import { propertyQuestions } from "@/lib/questions";
import { ask, mode } from "@/lib/runs";
import { useStore } from "@/lib/store";
import type { StatusKey } from "@/lib/types";
import { dashboardFocus, propertyPanel } from "@/lib/ui";
import { useLoad } from "@/hooks/useClient";
import { StatusLegend } from "@/components/charts/Skyline";
import { countsFrom } from "@/components/charts/status";
import UnitGrid from "@/components/charts/UnitGrid";
import BalancesPanel from "@/components/dashboard/BalancesPanel";
import ChargesPanel from "@/components/dashboard/ChargesPanel";
import ExpiryPanel from "@/components/dashboard/ExpiryPanel";
import Icon from "@/components/ui/Icon";
import Stat from "@/components/ui/Stat";
import { NoDetail, Skeleton, Unreachable } from "@/components/ui/State";

function Panel({ slug }: { slug: string }) {
  const router = useRouter();
  const dashboard = useLoad(getDashboard);
  const detail = useLoad(() => getProperty(slug), slug);
  const [focus, setFocus] = useState<StatusKey | null>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const close = () => propertyPanel.set(null);

  const order = useMemo(() => [...(dashboard?.properties ?? [])].sort((a, b) => a.name.localeCompare(b.name)), [dashboard]);
  const at = order.findIndex((p) => p.slug === slug);
  const step = (by: number) => order.length && propertyPanel.set(order[(at + by + order.length) % order.length].slug);
  const names = useMemo(() => Object.fromEntries((dashboard?.properties ?? []).flatMap((p) => p.ledgers.map((id) => [id, p.name]))), [dashboard]);

  useEffect(() => {
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") propertyPanel.set(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const p = detail?.property ?? dashboard?.properties.find((x) => x.slug === slug);
  const across = p ? Math.min(44, Math.max(12, Math.round(Math.sqrt(p.units * 2.6)))) : 12;

  return (
    <>
      <div className="veil" onClick={close} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={p ? p.name : "Property"}>
        <div className="drawer-head">
          <div className="stack" style={{ gap: 6 }}>
            <h2 className="t-h1">{p ? p.name : "Property"}</h2>
            {p ? (
              <div className="row wrap" style={{ gap: 6 }}>
                {p.ledgers.map((id) => (
                  <span key={id} className="tag mono">
                    {id}
                  </span>
                ))}
                <span className="t-meta">{int(p.units)} units</span>
              </div>
            ) : null}
          </div>
          <div className="row" style={{ gap: 2 }}>
            <button type="button" className="btn btn-ghost btn-icon" aria-label="Previous property" title="Previous property" onClick={() => step(-1)}>
              <Icon name="chevron-left" />
            </button>
            <button type="button" className="btn btn-ghost btn-icon" aria-label="Next property" title="Next property" onClick={() => step(1)}>
              <Icon name="chevron-right" />
            </button>
            <button type="button" className="btn btn-ghost btn-icon" aria-label="Close" ref={closeButton} onClick={close}>
              <Icon name="x" />
            </button>
          </div>
        </div>

        <div className="drawer-body" key={slug}>
          {detail === null ? <Unreachable what="This property" /> : null}
          {detail === undefined ? (
            <>
              <Skeleton height={86} />
              <Skeleton height={180} />
              <Skeleton height={240} />
            </>
          ) : null}
          {detail ? (
            <>
              <div className="cells cells-4">
                <Stat label="Occupancy" value={pct(detail.kpis.occupancy)} tone={detail.kpis.occupancy < 90 ? "red" : undefined} sql={detail.sources.occupancy} />
                <Stat label="Vacant" value={int(detail.kpis.vacant)} sql={detail.sources.vacant} />
                <Stat label="On notice" value={int(detail.kpis.on_notice)} sql={detail.sources.on_notice} />
                <Stat label="Average rent" value={detail.kpis.avg_rent ? money(detail.kpis.avg_rent) : "n/a"} sql={detail.kpis.avg_rent ? detail.sources.avg_rent : undefined} />
              </div>

              <section className="stack" style={{ gap: 12 }}>
                <h3 className="t-h3">Every unit</h3>
                <div style={{ maxWidth: across * 14 }}>
                  <UnitGrid counts={countsFrom(detail.status)} across={across} focus={focus} label={`${detail.property.name}: ${detail.kpis.units} units, ${pct(detail.kpis.occupancy)} occupied`} />
                </div>
                <StatusLegend status={detail.status.filter((s) => s.units > 0)} focus={focus} onFocus={setFocus} />
              </section>

              {detail.ledgers.length > 1 ? (
                <section className="stack" style={{ gap: 8 }}>
                  <h3 className="t-h3">Its ledgers</h3>
                  <div className="panel table-wrap">
                    <table className="table table-compact">
                      <thead>
                        <tr>
                          <th>Ledger</th>
                          <th className="r">Units</th>
                          <th className="r">Occupied</th>
                          <th className="r">Vacant</th>
                          <th className="r">Average rent</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail.ledgers.map((l) => (
                          <tr key={l.id}>
                            <td className="mono">{l.id}</td>
                            <td className="r">{int(l.units)}</td>
                            <td className="r">{l.units ? pct(l.occupancy) : ""}</td>
                            <td className="r">{l.units ? l.vacant : ""}</td>
                            <td className="r">{l.avg_rent ? money(l.avg_rent) : ""}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ) : null}

              {detail.property.detail ? (
                <>
                  <div className="panel" style={{ overflow: "hidden" }}>
                    <ChargesPanel revenue={detail.revenue} sql={detail.sources.net_charges} compact />
                  </div>
                  <div className="panel" style={{ overflow: "hidden" }}>
                    <ExpiryPanel expirations={detail.expirations} asOf={detail.as_of} names={names} sql={detail.sources.expiring} compact />
                  </div>
                  <div className="panel" style={{ overflow: "hidden" }}>
                    <BalancesPanel balances={detail.balances} names={names} sql={detail.sources.balances} compact />
                  </div>
                </>
              ) : (
                <NoDetail what="charges, lease dates and balances" />
              )}

              <section className="stack" style={{ gap: 8 }}>
                <h3 className="t-h3">Ask about {detail.property.name}</h3>
                <div className="stack" style={{ gap: 6 }}>
                  {propertyQuestions(detail.property.name, detail.property.detail).map((q) => (
                    <button
                      key={q}
                      type="button"
                      className="btn"
                      style={{ justifyContent: "space-between", height: 36 }}
                      onClick={() => {
                        close();
                        mode.set("ask");
                        ask(q);
                        router.push("/chat");
                      }}
                    >
                      {q}
                      <Icon name="arrow-right" size={14} />
                    </button>
                  ))}
                </div>
                <div>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      dashboardFocus.set(slug);
                      close();
                      router.push("/dashboard");
                    }}
                  >
                    <Icon name="dashboard" size={15} />
                    Focus the dashboard on this property
                  </button>
                </div>
              </section>
            </>
          ) : null}
        </div>
      </aside>
    </>
  );
}

/** Slides in from the right with everything about one property. Opened from the skyline, the tables, the charts or search. */
export default function PropertyPanel() {
  const slug = useStore(propertyPanel);
  return slug ? <Panel slug={slug} /> : null;
}
