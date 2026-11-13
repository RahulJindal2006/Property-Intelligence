"use client";

import Link from "next/link";
import { useState } from "react";
import { LIBRARY } from "@/lib/questions";
import { ask, mode, runs } from "@/lib/runs";
import { useStore } from "@/lib/store";
import Icon from "@/components/ui/Icon";

/** Questions known to work, grouped by topic. Choosing one asks it. */
export default function Library({ onPick }: { onPick?: () => void }) {
  const [filter, setFilter] = useState("");
  const busy = useStore(runs).some((r) => r.status === "running");
  const words = filter.toLowerCase().split(/\s+/).filter(Boolean);
  const groups = LIBRARY.map((g) => ({ ...g, questions: g.questions.filter((q) => words.every((w) => q.toLowerCase().includes(w) || g.topic.toLowerCase().includes(w))) })).filter((g) => g.questions.length);

  return (
    <>
      <div className="stack" style={{ gap: 10 }}>
        <div className="row-between">
          <h2 className="t-h3">Question library</h2>
          <Link href="/schema" className="t-meta" style={{ textDecoration: "underline", textUnderlineOffset: 3 }} onClick={onPick}>
            See the tables
          </Link>
        </div>
        <label className="search">
          <Icon name="search" size={14} />
          <input className="input" style={{ height: 32, fontSize: 13 }} value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter questions" aria-label="Filter questions" />
        </label>
      </div>
      {groups.map((g) => (
        <div key={g.topic} className="lib-group">
          <h3>
            {g.topic}
            <span>{g.reads}</span>
          </h3>
          {g.questions.map((q) => (
            <button
              key={q}
              type="button"
              className="lib-q"
              disabled={busy}
              onClick={() => {
                mode.set("ask");
                ask(q);
                onPick?.();
              }}
            >
              {q}
            </button>
          ))}
        </div>
      ))}
      {groups.length === 0 ? <p className="mute t-small">No question in the library matches. Type your own below.</p> : null}
    </>
  );
}
