"use client";

import { useRouter } from "next/navigation";
import { runQuery } from "@/lib/api";
import { cell, int, pct } from "@/lib/format";
import { editInConsole, runSql } from "@/lib/runs";
import type { SchemaField } from "@/lib/types";
import { useLoad } from "@/hooks/useClient";
import BarList from "@/components/charts/BarList";
import Icon from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/State";

// The two queries a profile is made of. They go through the same read-only endpoint as the SQL console.
const statsSql = (table: string, column: string) =>
  `SELECT COUNT(*) AS Total_Rows, COUNT(${column}) AS Filled, COUNT(DISTINCT ${column}) AS Distinct_Values, MIN(${column}) AS Lowest, MAX(${column}) AS Highest FROM ${table}`;
const topSql = (table: string, column: string) =>
  `SELECT ${column}, COUNT(*) AS Row_Count FROM ${table} WHERE ${column} IS NOT NULL GROUP BY ${column} ORDER BY Row_Count DESC, ${column} LIMIT 5`;

interface Profile {
  rows: number;
  filled: number;
  distinct: number;
  lowest: unknown;
  highest: unknown;
  top: { value: unknown; rows: number }[];
}

const profiles = new Map<string, Promise<Profile>>();

function profile(table: string, column: string): Promise<Profile> {
  const key = `${table}.${column}`;
  let request = profiles.get(key);
  if (!request) {
    request = (async () => {
      const [stats, top] = await Promise.all([runQuery(statsSql(table, column)), runQuery(topSql(table, column))]);
      if ("error" in stats || "error" in top) throw new Error("the profile queries did not run");
      const s = stats.rows[0];
      return {
        rows: Number(s.Total_Rows),
        filled: Number(s.Filled),
        distinct: Number(s.Distinct_Values),
        lowest: s.Lowest,
        highest: s.Highest,
        top: top.rows.map((r) => ({ value: r[column], rows: Number(r.Row_Count) })),
      };
    })();
    request.catch(() => profiles.delete(key)); // a failed profile may be tried again
    profiles.set(key, request);
  }
  return request;
}

const DATES = /^(Move_In|Move_Out|Lease_Expiration)$/;

/** What a column actually holds, counted live: how full it is, how varied, its range and its most common values. */
export default function ColumnProfile({ table, field }: { table: string; field: SchemaField }) {
  const router = useRouter();
  const data = useLoad(() => profile(table, field.name), `${table}.${field.name}`);

  if (data === undefined) return <Skeleton height={96} />;
  if (data === null) return <p className="mute t-small">This column could not be profiled just now. The API did not answer.</p>;

  const numeric = field.type === "INTEGER" || field.type === "REAL";
  const ranged = numeric || DATES.test(field.name);
  const show = (v: unknown) => (numeric ? cell(v, field.name) : String(v ?? ""));
  const unique = data.distinct === data.filled && data.filled > 1;
  const explore = topSql(table, field.name);

  return (
    <div className="profile">
      <dl>
        <div>
          <dt>Filled</dt>
          <dd>{data.filled === data.rows ? "Every row" : `${int(data.filled)} of ${int(data.rows)}`}</dd>
          {data.filled !== data.rows ? <span className="t-meta">{pct((data.filled / data.rows) * 100, 0)} of rows, the rest are NULL</span> : null}
        </div>
        <div>
          <dt>Distinct values</dt>
          <dd>{int(data.distinct)}</dd>
          {unique ? <span className="t-meta">No value repeats</span> : null}
        </div>
        {ranged && data.filled ? (
          <div style={{ gridColumn: "1 / -1" }}>
            <dt>Range</dt>
            <dd>
              {show(data.lowest)} <span className="mute">to</span> {show(data.highest)}
            </dd>
          </div>
        ) : null}
      </dl>
      <div className="stack" style={{ gap: 8 }}>
        <div className="row-between">
          <span className="t-meta">{data.distinct <= data.top.length ? (data.distinct === 1 ? "The only value" : `All ${data.distinct} values, by rows`) : "Most common values, by rows"}</span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              editInConsole(explore);
              runSql(explore);
              router.push("/chat");
            }}
          >
            <Icon name="terminal" size={14} />
            Open in the console
          </button>
        </div>
        <BarList mono={!numeric} labelWidth={190} items={data.top.map((t) => ({ label: show(t.value), value: t.rows, text: int(t.rows) }))} />
      </div>
    </div>
  );
}
