"use client";

import { useState } from "react";
import { duration, plural } from "@/lib/format";
import type { Run } from "@/lib/runs";
import Icon from "@/components/ui/Icon";

type State = "done" | "active" | "waiting" | "failed";
interface Step {
  label: string;
  state: State;
  took?: number;
}

/** The steps a run goes through, worked out from how far it has got. */
function stepsOf(run: Run): Step[] {
  const { at, status, error } = run;
  const running = status === "running";
  const span = (from: number | undefined, to: number | undefined) => (from !== undefined && to !== undefined ? Math.max(0, to - from) : undefined);
  const ran = run.rows ? `${plural(run.rows.length, "row")}${run.queryMs !== undefined ? ` in ${duration(run.queryMs)}` : ""}` : "";

  if (run.kind === "sql") {
    if (error === "blocked") return [{ label: "Refused: not a read-only query", state: "failed" }];
    return [
      { label: "Read-only check passed", state: "done" },
      error ? { label: error === "timeout" ? "Stopped: took too long" : "Did not run", state: "failed" } : run.rows ? { label: `Ran: ${ran}`, state: "done" } : { label: "Running", state: "active" },
    ];
  }

  // An answer that ends in a problem before any step reported back was never read by the model at all.
  if (!run.intent || (error && at.intent === undefined)) {
    if (!running) {
      const why: Record<string, string> = { not_configured: "Assistant is switched off", rate_limited: "Limit reached", too_long: "Question too long" };
      return [{ label: why[error ?? ""] ?? "No reply", state: "failed" }];
    }
    return [
      { label: "Reading the question", state: "active" },
      { label: "Write the query", state: "waiting" },
      { label: "Run it", state: "waiting" },
      { label: "Summarise", state: "waiting" },
    ];
  }

  const understood: Step = { label: run.intent === "DATA" ? "Data question" : "Conversation", state: "done", took: at.intent };
  if (run.intent === "CHAT") return [understood, running ? { label: "Replying", state: "active" } : { label: "Replied", state: error ? "failed" : "done", took: span(at.intent, at.done) }];

  const steps: Step[] = [understood];
  if (error === "blocked") return [...steps, { label: "Query refused: it would change data", state: "failed" }];
  steps.push(run.sql ? { label: "Wrote the query", state: "done", took: span(at.intent, at.sql) } : running ? { label: "Writing the query", state: "active" } : { label: "No query", state: "failed" });
  if (!run.sql) return running ? [...steps, { label: "Run it", state: "waiting" }, { label: "Summarise", state: "waiting" }] : steps;
  if (error === "query_error") return [...steps, { label: "The database rejected it", state: "failed" }];
  if (error === "timeout") return [...steps, { label: "Stopped: took too long", state: "failed" }];
  steps.push(run.rows ? { label: `Ran: ${ran}`, state: "done" } : running ? { label: "Running it", state: "active" } : { label: "No rows came back", state: "done" });
  if (run.rows) steps.push(running ? { label: "Summarising", state: "active" } : { label: "Summarised", state: error ? "failed" : "done", took: span(at.rows, at.done) });
  else if (running) steps.push({ label: "Summarise", state: "waiting" });
  return steps;
}

/**
 * Shows an answer being worked out, one step at a time, and how long each step took.
 * Once it has finished without trouble the steps fold into one line, which opens them again.
 */
export default function Trace({ run }: { run: Run }) {
  const [open, setOpen] = useState(false);
  const steps = stepsOf(run);
  const settled = run.status === "done" && !run.error;
  if (settled && !open) {
    return (
      <button type="button" className="trace-fold" aria-expanded="false" onClick={() => setOpen(true)}>
        <Icon name="check" size={13} />
        {plural(steps.length, "step")}
        {run.at.done !== undefined ? ` in ${duration(run.at.done)}` : ""}
        <Icon name="chevron-down" size={12} />
      </button>
    );
  }
  return (
    <ol className="trace" aria-label="Steps">
      {steps.map((step, i) => (
        <li key={i} className="row" style={{ gap: 4 }}>
          {i > 0 ? <Icon name="chevron-right" size={12} className="trace-arrow" /> : null}
          <span className="trace-step" data-state={step.state}>
            <i>{step.state === "done" ? <Icon name="check" size={13} /> : step.state === "failed" ? <Icon name="x" size={13} /> : null}</i>
            {step.label}
            {step.took !== undefined ? <small>{duration(step.took)}</small> : null}
          </span>
        </li>
      ))}
      {settled ? (
        <li>
          <button type="button" className="trace-fold" aria-label="Hide the steps" aria-expanded="true" onClick={() => setOpen(false)}>
            <Icon name="chevron-up" size={12} />
          </button>
        </li>
      ) : null}
    </ol>
  );
}
