"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { runQuery } from "@/lib/api";
import { duration, plural } from "@/lib/format";
import { editInConsole } from "@/lib/runs";
import type { QueryResult } from "@/lib/types";
import Icon from "./Icon";
import ResultTable from "./ResultTable";
import SqlBlock from "./SqlBlock";
import { Skeleton } from "./State";

/** A query that can be run where it stands, or taken to the SQL console to change. */
export default function RunnableQuery({ sql, label }: { sql: string; label?: string }) {
  const router = useRouter();
  // a result is kept with the query it belongs to, so it disappears when the query changes
  const [ran, setRan] = useState<{ sql: string; result: QueryResult | "running" | "unreachable" } | null>(null);
  const result = ran && ran.sql === sql ? ran.result : null;

  const run = async () => {
    setRan({ sql, result: "running" });
    try {
      setRan({ sql, result: await runQuery(sql) });
    } catch {
      setRan({ sql, result: "unreachable" });
    }
  };

  return (
    <div className="stack">
      <SqlBlock
        sql={sql}
        label={label ?? "Query"}
        actions={
          <>
            <button type="button" className="btn btn-sm" onClick={run} disabled={result === "running"}>
              <Icon name="play" size={12} />
              {result === "running" ? "Running" : "Run"}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                editInConsole(sql);
                router.push("/chat");
              }}
            >
              <Icon name="terminal" size={14} />
              Edit in console
            </button>
          </>
        }
      />
      {result === "running" ? <Skeleton height={120} /> : null}
      {result === "unreachable" ? (
        <div className="note note-red" role="alert">
          <Icon name="alert" />
          <div>
            <b>The query was not sent.</b> The API did not respond.
          </div>
        </div>
      ) : null}
      {result && typeof result === "object" && "error" in result ? (
        <div className="note note-red" role="alert">
          <Icon name="alert" />
          <div>
            <b>The query did not run.</b> {result.message}
          </div>
        </div>
      ) : null}
      {result && typeof result === "object" && !("error" in result) ? (
        <div className="panel" style={{ overflow: "hidden" }}>
          <ResultTable rows={result.rows} compact />
          <div className="panel-foot">
            <span>
              {plural(result.row_count, "row")}
              {result.truncated ? ", cut at the limit," : ""} in {duration(result.ms)}
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
