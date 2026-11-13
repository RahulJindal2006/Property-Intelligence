"use client";

import { useEffect, useRef } from "react";
import { download } from "@/lib/csv";
import { STARTERS } from "@/lib/questions";
import { ask, clearRuns, mode, runs } from "@/lib/runs";
import { useStore } from "@/lib/store";
import Composer from "@/components/ask/Composer";
import RunView from "@/components/ask/RunView";
import Icon from "@/components/ui/Icon";

function transcript(): string {
  return runs
    .get()
    .map((r) => [`${r.kind === "sql" ? "SQL" : "Q"}: ${r.question}`, r.answer ? `A: ${r.answer}` : "", r.kind === "ask" && r.sql ? `SQL: ${r.sql}` : "", r.rows ? `Rows: ${r.rows.length}` : ""].filter(Boolean).join("\n"))
    .join("\n\n");
}

export default function AskPage() {
  const list = useStore(runs);
  const current = useStore(mode);
  const arrived = useRef(false);
  const newest = list[list.length - 1]?.id;

  // A question passed in the address (?q=...) is asked once on arrival, then removed from the address
  // so that reloading the page does not ask it again.
  useEffect(() => {
    if (arrived.current) return;
    arrived.current = true;
    const q = new URLSearchParams(window.location.search).get("q");
    if (!q) return;
    window.history.replaceState(null, "", window.location.pathname);
    ask(q);
  }, []);

  // bring a new run to the top of the view, so its answer is read from the start
  useEffect(() => {
    if (newest) document.getElementById(`run-${newest}`)?.scrollIntoView({ block: "start" });
  }, [newest]);

  return (
    <div className="ask">
      <div className="ask-main">
        <div className="ask-thread">
          <div className="ask-inner">
            {list.length === 0 ? (
              <div className="ask-empty">
                <h1 className="t-page">What do you want to know?</h1>
                <p className="t-lede">{current === "ask" ? "Ask in plain English. You will see the SQL behind the answer." : "Write a SELECT. Anything that would change data is refused."}</p>
                <div className="starters">
                  {STARTERS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      className="starter"
                      onClick={() => {
                        mode.set("ask");
                        ask(q);
                      }}
                    >
                      {q}
                      <Icon name="arrow-right" size={14} />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                <div className="row" style={{ padding: "14px 0 0", justifyContent: "flex-end", gap: 2 }}>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => download("property-intelligence-transcript.txt", transcript(), "text/plain")}>
                    <Icon name="download" size={14} />
                    Transcript
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={clearRuns}>
                    Clear
                  </button>
                </div>
                {list.map((run) => (
                  <RunView key={run.id} run={run} />
                ))}
              </>
            )}
          </div>
        </div>
        <div className="ask-inner" style={{ width: "100%" }}>
          <Composer />
        </div>
      </div>
    </div>
  );
}
