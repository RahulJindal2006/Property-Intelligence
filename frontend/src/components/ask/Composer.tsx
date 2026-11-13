"use client";

import { useEffect, useRef, useState } from "react";
import { useClientValue, useLoad } from "@/hooks/useClient";
import { getPipeline } from "@/lib/api";
import { int } from "@/lib/format";
import { ask, draftSql, mode, runSql, runs } from "@/lib/runs";
import { useStore } from "@/lib/store";
import Icon from "@/components/ui/Icon";
import Popover from "@/components/ui/Popover";
import Library from "./Library";

/** Where a question is typed, in plain English or as SQL. */
export default function Composer() {
  const current = useStore(mode);
  const sql = useStore(draftSql);
  const list = useStore(runs);
  const [question, setQuestion] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const mac = useClientValue(() => /Mac|iPhone|iPad/.test(navigator.platform), false);
  const limits = useLoad(getPipeline)?.limits;
  const busy = list.some((r) => r.status === "running");
  const text = current === "ask" ? question : sql;
  const setText = current === "ask" ? setQuestion : (value: string) => draftSql.set(value);

  // grow with the text, up to a limit
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [text, current]);

  useEffect(() => {
    box.current?.focus({ preventScroll: true });
  }, [current]);

  const send = () => {
    if (!text.trim() || busy) return;
    if (current === "ask") {
      ask(text);
      setQuestion("");
    } else {
      runSql(text);
    }
  };

  return (
    <div className="composer-wrap">
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <textarea
          ref={box}
          rows={1}
          className={current === "sql" ? "mono" : undefined}
          value={text}
          spellCheck={current === "ask"}
          maxLength={current === "ask" ? 400 : 4000}
          placeholder={current === "ask" ? "Ask about occupancy, rent, leases, balances or charges" : "SELECT Property_Name, Total_Units FROM property_summary WHERE Total_Units > 0;"}
          aria-label={current === "ask" ? "Your question" : "SQL query"}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (current === "ask" ? !e.shiftKey : e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              send();
            } else if (e.key === "ArrowUp" && current === "ask" && !question) {
              const last = [...list].reverse().find((r) => r.kind === "ask");
              if (last) setQuestion(last.question);
            }
          }}
        />
        <div className="composer-row">
          <div className="row">
            <div className="seg" role="group" aria-label="How to ask">
              <button type="button" aria-pressed={current === "ask"} onClick={() => mode.set("ask")}>
                <Icon name="ask" size={14} />
                Ask
              </button>
              <button type="button" aria-pressed={current === "sql"} onClick={() => mode.set("sql")}>
                <Icon name="terminal" size={14} />
                SQL
              </button>
            </div>
            <span className="only-narrow">
              <Popover
                width={340}
                trigger={(props) => (
                  <button type="button" className="btn btn-ghost btn-sm" {...props}>
                    <Icon name="book" size={14} />
                    Questions
                  </button>
                )}
              >
                {(close) => (
                  <div className="stack" style={{ padding: 14, gap: 16, maxHeight: "min(60vh, 460px)", overflowY: "auto" }}>
                    <Library onPick={close} />
                  </div>
                )}
              </Popover>
            </span>
          </div>
          <button type="submit" className="btn btn-primary" disabled={!text.trim() || busy}>
            {busy ? "Working" : current === "ask" ? "Ask" : "Run"}
            <kbd style={{ opacity: 0.6, fontSize: 12 }}>{current === "ask" ? "↵" : mac ? "⌘↵" : "Ctrl ↵"}</kbd>
          </button>
        </div>
      </form>
      <div className="composer-hint">
        {current === "ask" ? (
          <span>A language model writes the answer from the query result. The SQL is always shown so you can check it.</span>
        ) : (
          <span>Read-only. One SELECT at a time{limits ? `, stopped after ${limits.seconds} seconds, cut at ${int(limits.rows)} rows` : ""}.</span>
        )}
      </div>
    </div>
  );
}
