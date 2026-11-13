"use client";

import { useState } from "react";
import { ask, editInConsole, runSql, type Run } from "@/lib/runs";
import { tablesRead } from "@/lib/sql";
import Icon from "@/components/ui/Icon";
import SqlBlock from "@/components/ui/SqlBlock";
import ReportDialog from "./ReportDialog";
import ResultView from "./ResultView";
import Trace from "./Trace";

function Problem({ run }: { run: Run }) {
  const retry = (
    <button type="button" className="link" onClick={() => (run.kind === "sql" ? runSql(run.question) : ask(run.question))}>
      Try again
    </button>
  );
  const text: Record<string, React.ReactNode> = {
    network_error: (
      <>
        <b>No answer came back.</b> The service could not be reached. {retry}
      </>
    ),
    not_configured: (
      <>
        <b>The assistant is switched off here.</b> No API key is set on the server. The SQL console, dashboard and every other page work without it.
      </>
    ),
    model_error: (
      <>
        <b>The assistant could not answer.</b> {run.answer} {retry}
      </>
    ),
    rate_limited: (
      <>
        <b>That is the limit for now.</b> {run.answer}
      </>
    ),
    blocked: (
      <>
        <b>Refused.</b> That would change the database. Only SELECT statements are run, and the connection itself is read-only.
      </>
    ),
    timeout: (
      <>
        <b>Stopped.</b> {run.answer} {run.kind === "sql" ? "Narrow it with a WHERE clause or a LIMIT." : "Asking about one property, or a shorter period, usually gets through."}
      </>
    ),
    query_error:
      run.kind === "sql" ? (
        <>
          <b>The query did not run.</b> <span className="mono">{run.answer}</span>
        </>
      ) : (
        <>
          <b>The generated query did not run.</b> The model wrote SQL the database rejected. Rephrasing the question usually fixes it.
        </>
      ),
  };
  // A limit that was reached is expected, not a fault, so it is said plainly rather than in red.
  const calm = run.error === "rate_limited" || run.error === "too_long";
  return (
    <div className={calm ? "note" : "note note-red"} role={calm ? "status" : "alert"}>
      <Icon name={calm ? "info" : "alert"} />
      <div>{text[run.error ?? ""] ?? run.answer}</div>
    </div>
  );
}

/** One question or query and everything that came of it: the steps, the answer, the rows and the SQL. */
export default function RunView({ run }: { run: Run }) {
  const [reporting, setReporting] = useState(false);
  const done = run.status === "done";
  const showSql = run.sql && run.kind === "ask";
  const tables = run.sql ? tablesRead(run.sql) : [];

  return (
    <article className="run" id={`run-${run.id}`}>
      {run.kind === "sql" ? (
        <div className="stack" style={{ gap: 8 }}>
          <span className="row">
            <span className="tag">
              <Icon name="terminal" size={12} />
              SQL console
            </span>
          </span>
          <SqlBlock sql={run.question} />
        </div>
      ) : (
        <h2 className="run-q">{run.question}</h2>
      )}

      <Trace run={run} />

      {run.error ? <Problem run={run} /> : null}
      {!run.error && run.answer ? <p className="run-answer">{run.answer}</p> : null}
      {run.rows && run.rows.length ? <ResultView rows={run.rows} sql={run.sql} truncated={run.truncated} name={`property-intelligence-${run.id}`} /> : null}
      {run.kind === "sql" && done && !run.error && run.rows && !run.rows.length ? <p className="mute">The query ran and returned no rows.</p> : null}

      {showSql ? (
        <SqlBlock
          sql={run.sql as string}
          label={tables.length ? `The query, reading ${tables.join(" and ")}` : "The query"}
          actions={
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => editInConsole(run.sql as string)}>
              <Icon name="terminal" size={14} />
              Edit in console
            </button>
          }
        />
      ) : null}

      {done && run.kind === "ask" && !run.error ? (
        <div className="run-foot">
          <button type="button" onClick={() => setReporting(true)}>
            Report a wrong answer
          </button>
        </div>
      ) : null}
      {reporting ? <ReportDialog question={run.question} onClose={() => setReporting(false)} /> : null}
    </article>
  );
}
