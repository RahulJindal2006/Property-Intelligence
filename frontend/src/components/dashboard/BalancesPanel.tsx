"use client";

import { useState } from "react";
import { int, money, moneyShort, plural } from "@/lib/format";
import type { Balances } from "@/lib/types";
import { Source } from "@/components/ui/Stat";

const BUCKETS: { label: string; from: number; to: number }[] = [
  { label: "Under $500", from: 0, to: 500 },
  { label: "$500 to $1,999", from: 500, to: 2000 },
  { label: "$2,000 to $4,999", from: 2000, to: 5000 },
  { label: "$5,000 to $9,999", from: 5000, to: 10000 },
  { label: "$10,000 and over", from: 10000, to: Infinity },
];

/** Who owes what. The bars count residents by the size of their balance; selecting one lists them. */
export default function BalancesPanel({ balances, names, sql, compact }: { balances: Balances; /** Ledger id to property name. Left out when every row is the same property: the ledger is shown instead. */ names?: Record<string, string>; sql?: string; compact?: boolean }) {
  const [bucket, setBucket] = useState<number | null>(null);
  const [shown, setShown] = useState(compact ? 5 : 8);
  const groups = BUCKETS.map((b) => {
    const members = balances.residents.filter((r) => r.balance >= b.from && r.balance < b.to);
    return { ...b, count: members.length, total: members.reduce((n, r) => n + r.balance, 0) };
  });
  const most = Math.max(...groups.map((g) => g.count), 1);
  const picked = bucket === null ? null : BUCKETS[bucket];
  const listed = picked ? balances.residents.filter((r) => r.balance >= picked.from && r.balance < picked.to) : balances.residents;

  return (
    <div>
      <div className="panel-head">
        <div>
          <h2>Balances owed</h2>
          <p>
            <b style={{ color: "var(--fg)" }}>{plural(balances.count, "resident")}</b> owe {money(balances.total)} in total
          </p>
        </div>
        <span className="row">
          {sql ? <Source sql={sql} what="balances owed" /> : null}
          {picked ? (
            <button type="button" className="btn btn-sm" onClick={() => setBucket(null)}>
              {picked.label} only. Clear
            </button>
          ) : null}
        </span>
      </div>
      {balances.count === 0 ? (
        <div className="empty">No resident here owes a balance.</div>
      ) : (
        <div className={compact ? "stack" : "cells cells-5-7"} style={compact ? { gap: 0 } : { border: 0, borderRadius: 0 }}>
          <div className="panel-body">
            <div className="buckets" role="group" aria-label="Residents by size of balance">
              {groups.map((g, i) => (
                <button key={g.label} type="button" className="bucket" aria-pressed={bucket === i} onClick={() => { setBucket(bucket === i ? null : i); setShown(compact ? 5 : 8); }} disabled={!g.count}>
                  <span className="bucket-bar">
                    <i style={{ height: `${(g.count / most) * 100}%`, opacity: bucket !== null && bucket !== i ? 0.3 : 1 }} />
                  </span>
                  <b>{int(g.count)}</b>
                  <span>
                    {g.label}
                    <br />
                    {moneyShort(g.total)}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="table-wrap">
              <table className="table table-compact">
                <thead>
                  <tr>
                    <th>Resident</th>
                    <th className="tiny-hide">Unit</th>
                    {compact ? null : <th>{names ? "Property" : "Ledger"}</th>}
                    <th className="r">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {listed.slice(0, shown).map((r, i) => (
                    <tr key={`${r.ledger}-${r.unit}-${r.name}-${i}`}>
                      <td className="nowrap">
                        {r.name}
                        <span className="sub mono tiny-show">{r.unit}</span>
                      </td>
                      <td className="mono nowrap tiny-hide">{r.unit}</td>
                      {compact ? null : names ? <td className="dim">{names[r.ledger] ?? r.ledger}</td> : <td className="mono dim">{r.ledger}</td>}
                      <td className="r">{money(r.balance, 2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {listed.length > shown ? (
              <div className="panel-foot">
                <span>
                  Showing {shown} of {int(listed.length)}, largest first
                </span>
                <button type="button" className="btn btn-sm" onClick={() => setShown((n) => n + 25)}>
                  Show 25 more
                </button>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
