"use client";

import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from "recharts";
import { int, money, pct } from "@/lib/format";
import type { Property } from "@/lib/types";
import { TipRow } from "@/components/charts/tip";

const radius = (units: number) => 3 + Math.sqrt(units) * 0.52;

/** Each property by occupancy and average rent, sized by units. Rent is on a log scale so one expensive building does not flatten the rest. */
export default function RentScatter({ properties, focus, onFocus }: { properties: Property[]; focus: string | null; onFocus: (slug: string | null) => void }) {
  const points = properties.filter((p) => p.avg_rent);
  const lowest = Math.min(...points.map((p) => p.occupancy));
  const from = Math.min(88, Math.floor(lowest / 2) * 2 - 2);
  // the outlier and the one in focus get a name beside them; the rest are named on hover
  const named = new Set([[...points].sort((a, b) => a.occupancy - b.occupancy)[0]?.slug, focus]);
  const ticks = Array.from({ length: Math.floor((100 - from) / 4) + 1 }, (_, i) => 100 - i * 4).reverse();

  return (
    <div>
      <div className="panel-head">
        <div>
          <h2>Rent and occupancy</h2>
          <p>One circle per property, sized by units.</p>
        </div>
      </div>
      <div style={{ padding: "12px 12px 8px 4px", height: 388 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 16, right: 20, bottom: 18, left: 6 }}>
            <CartesianGrid />
            <XAxis type="number" dataKey="occupancy" domain={[from, 100]} ticks={ticks} tickFormatter={(v) => `${v}%`} tickLine={false} axisLine={{ stroke: "var(--line-strong)" }} label={{ value: "Occupied", position: "insideBottom", offset: -10 }} />
            <YAxis type="number" dataKey="avg_rent" scale="log" domain={[1400, 9000]} ticks={[1500, 2000, 3000, 4000, 6000, 8000]} tickFormatter={(v) => money(v)} tickLine={false} axisLine={false} width={56} />
            <Tooltip
              cursor={false}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const p = active && payload?.length ? (payload[0].payload as Property) : null;
                return p ? (
                  <div className="tip inline" style={{ minWidth: 180 }}>
                    <b>{p.name}</b>
                    <TipRow label="Occupied" value={pct(p.occupancy)} />
                    <TipRow label="Average rent" value={money(p.avg_rent ?? 0)} />
                    <TipRow label="Units" value={int(p.units)} />
                  </div>
                ) : null;
              }}
            />
            <Scatter
              data={points}
              isAnimationActive={false}
              onClick={(point) => {
                const slug = (point as unknown as { payload: Property }).payload.slug;
                onFocus(focus === slug ? null : slug);
              }}
              shape={(props: unknown) => {
                const { cx, cy, payload } = props as { cx: number; cy: number; payload: Property };
                const r = radius(payload.units);
                const on = focus === payload.slug;
                return (
                  <g className="bubble" opacity={focus && !on ? 0.3 : 1}>
                    <circle cx={cx} cy={cy} r={r} fill="var(--series)" fillOpacity={on ? 0.9 : 0.16} stroke="var(--series)" strokeWidth={1.5} />
                    {named.has(payload.slug) ? (
                      <text x={cx + r + 6} y={cy + 4} fontSize={11.5} fill="var(--fg-2)">
                        {payload.name}
                      </text>
                    ) : null}
                  </g>
                );
              }}
            />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
