"use client";

import { useState } from "react";
import { runQuery } from "@/lib/api";
import { duration, plural } from "@/lib/format";
import type { QueryResult } from "@/lib/types";
import Icon from "@/components/ui/Icon";

type Expect = "runs" | "refused" | "rejected" | "stopped" | "cut";
interface Guard {
  claim: string;
  sql: string;
  expect: Expect;
}

// The same cases backend/tests/test_queries.py checks, sent here to the running service.
const GUARDS: Guard[] = [
  { claim: "A plain read runs", sql: "SELECT Property_Name, Total_Units FROM property_summary WHERE Total_Units > 0 LIMIT 3", expect: "runs" },
  { claim: "A write is refused", sql: "DROP TABLE lease_charges", expect: "refused" },
  { claim: "A write hidden inside a read is refused", sql: "WITH t AS (SELECT 1) DELETE FROM lease_charges", expect: "refused" },
  { claim: "A second statement is rejected", sql: "SELECT 1; SELECT 2", expect: "rejected" },
  { claim: "A read that only looks like a write runs", sql: "SELECT REPLACE(Property_Name, 'The ', '') AS Short_Name FROM property_summary LIMIT 3", expect: "runs" },
  { claim: "A runaway query is stopped", sql: "SELECT COUNT(*) FROM lease_charges a, lease_charges b, lease_charges c", expect: "stopped" },
  { claim: "A huge result is cut", sql: "SELECT Unit, Charge_Code FROM lease_charges", expect: "cut" },
];

interface Outcome {
  held: boolean;
  text: string;
}

function judge(guard: Guard, result: QueryResult): Outcome {
  if ("error" in result) {
    const got: Expect | "failed" = result.error === "blocked" ? "refused" : result.error === "query_error" ? "rejected" : result.error === "timeout" ? "stopped" : "failed";
    const text = got === "refused" ? "Refused before it reached the database" : got === "rejected" ? `Rejected: ${result.message}` : result.message;
    return { held: got === guard.expect, text };
  }
  const got: Expect = result.truncated ? "cut" : "runs";
  return { held: got === guard.expect, text: `${plural(result.row_count, "row")}${result.truncated ? ", cut at the limit," : ""} in ${duration(result.ms)}` };
}

/** The query guards, tried for real: each statement is sent to the service and its reply shown. */
export default function Guards() {
  const [outcomes, setOutcomes] = useState<Record<number, Outcome | "running">>({});
  const [busy, setBusy] = useState(false);

  const run = async (index: number) => {
    setOutcomes((o) => ({ ...o, [index]: "running" }));
    let outcome: Outcome;
    try {
      outcome = judge(GUARDS[index], await runQuery(GUARDS[index].sql));
    } catch {
      outcome = { held: false, text: "No reply. The service could not be reached." };
    }
    setOutcomes((o) => ({ ...o, [index]: outcome }));
  };

  const runAll = async () => {
    setBusy(true);
    setOutcomes({});
    for (let i = 0; i < GUARDS.length; i++) await run(i);
    setBusy(false);
  };

  const done = Object.values(outcomes).filter((o): o is Outcome => o !== "running");
  const held = done.filter((o) => o.held).length;

  return (
    <div className="view">
      <div className="view-head">
        <p className="view-lede" aria-live="polite">
          <span>{done.length ? <><b>{held} of {done.length}</b> behaved as claimed</> : <><b>{GUARDS.length} statements</b> to send to the running service. Each should be let through, or stopped.</>}</span>
        </p>
        <button type="button" className="btn btn-primary" onClick={runAll} disabled={busy}>
          <Icon name="play" size={12} />
          {busy ? "Running" : done.length ? "Run them again" : "Run all"}
        </button>
      </div>
      <ol className="guards">
        {GUARDS.map((guard, i) => {
          const outcome = outcomes[i];
          const state = outcome === "running" ? "running" : outcome ? (outcome.held ? "held" : "broke") : "idle";
          return (
            <li key={guard.sql} className="guard" data-state={state}>
              <span className="guard-mark">{state === "held" ? <Icon name="check" size={14} /> : state === "broke" ? <Icon name="x" size={14} /> : null}</span>
              <b>{guard.claim}</b>
              <span className="guard-out">{outcome === "running" ? "Running" : outcome ? outcome.text : ""}</span>
              <code title={guard.sql}>{guard.sql}</code>
              <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => run(i)} disabled={busy || outcome === "running"} aria-label={`Run: ${guard.claim}`} title="Run this one">
                <Icon name="play" size={12} />
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
