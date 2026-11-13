"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getDashboard, getExamples, getPipeline, getSchema } from "@/lib/api";
import { duration, int, moneyShort, pct, plural } from "@/lib/format";
import { STARTERS } from "@/lib/questions";
import { ask, mode } from "@/lib/runs";
import type { Example } from "@/lib/types";
import { useLoad } from "@/hooks/useClient";
import Skyline from "@/components/charts/Skyline";
import Icon from "@/components/ui/Icon";
import ResultTable from "@/components/ui/ResultTable";
import SqlBlock from "@/components/ui/SqlBlock";
import Stat from "@/components/ui/Stat";
import { Skeleton, Unreachable } from "@/components/ui/State";

const PLACEHOLDER = "Which properties have the lowest occupancy?";

/** Three real questions. Pick one to see its query and the rows it returns right now. */
function Demo({ examples, onAsk }: { examples: Example[]; onAsk: (q: string) => void }) {
  const [pick, setPick] = useState(0);
  const example = examples[pick];
  const numericColumn = Object.keys(example.rows[0] ?? {}).reverse().find((c) => typeof example.rows[0][c] === "number");
  return (
    <div className="demo">
      <div className="demo-picks" role="tablist" aria-label="Worked examples">
        {examples.map((e, i) => (
          <button key={e.label} type="button" role="tab" className="demo-pick" aria-selected={i === pick} onClick={() => setPick(i)}>
            {e.question}
          </button>
        ))}
      </div>
      <div className="demo-out" key={pick}>
        <SqlBlock sql={example.sql} />
        <ResultTable rows={example.rows} bars={numericColumn} compact />
        <div className="row-between wrap">
          <span className="t-meta">
            {plural(example.rows.length, "row")}, live from the database in {duration(example.ms)}
          </span>
          <button type="button" className="btn btn-sm" onClick={() => onAsk(example.question)}>
            Ask this yourself
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Overview() {
  const router = useRouter();
  const data = useLoad(getDashboard);
  const examples = useLoad(getExamples);
  const schema = useLoad(getSchema);
  const pipeline = useLoad(getPipeline);
  const [question, setQuestion] = useState("");

  const send = (q: string) => {
    mode.set("ask");
    ask(q.trim() || PLACEHOLDER);
    router.push("/chat");
  };

  const reports = pipeline ? pipeline.reports.rent_roll + pipeline.reports.availability : null;
  const charges = pipeline?.tables.find((t) => t.name === "lease_charges");

  return (
    <>
      <section className="hero">
        <h1 className="t-display">Ask the rent roll anything.</h1>
        <p className="t-lede">Fifty Excel reports in one database. Ask in plain English, and see the SQL behind every answer.</p>
        <form
          className="askbox"
          onSubmit={(e) => {
            e.preventDefault();
            send(question);
          }}
        >
          <input className="input" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder={PLACEHOLDER} aria-label="Your question" maxLength={400} />
          <button type="submit" className="btn btn-primary btn-lg">
            Ask
            <Icon name="enter" size={15} />
          </button>
        </form>
        <div className="tries">
          <span>Or try</span>
          {STARTERS.slice(1, 3).map((q) => (
            <button key={q} type="button" onClick={() => send(q)}>
              {q}
            </button>
          ))}
        </div>
      </section>

      {data === null ? (
        <section className="section">
          <Unreachable what="The portfolio" />
        </section>
      ) : data ? (
        <>
          <div className="figures hero-figures">
            <Stat label="Units" value={int(data.kpis.units)} sql={data.sources.units} />
            <Stat label="Properties" value={data.kpis.properties} />
            <Stat label="Occupied" value={pct(data.kpis.occupancy)} sql={data.sources.occupancy} />
            <Stat label="Billed a month" value={moneyShort(data.revenue.net)} sql={data.sources.net_charges} />
          </div>

          <section className="section">
            <div className="section-head">
              <div>
                <h2 className="t-h1">Every square is one unit</h2>
                <p>Vacancy sits on the top floors. Select a building to open it.</p>
              </div>
              <Link href="/dashboard" className="btn">
                Open the dashboard
              </Link>
            </div>
            <Skyline properties={data.properties} status={data.status} />
          </section>
        </>
      ) : (
        <section className="section">
          <Skeleton height={420} />
        </section>
      )}

      <section className="section">
        <div className="section-head">
          <div>
            <h2 className="t-h1">A question, and the query behind it</h2>
          </div>
          <Link href="/how-it-works" className="btn">
            See how it works
          </Link>
        </div>
        {examples === undefined ? <Skeleton height={320} /> : examples && examples.length ? <Demo examples={examples} onAsk={send} /> : <Unreachable what="The worked examples" />}
      </section>

      {reports && charges && schema && pipeline ? (
        <p className="built">
          Built from <b>{reports} Excel reports</b>, cleaned into <b>{int(charges.rows)} charge lines</b> across <b>{schema.stats.tables} tables</b>, and questioned through <b>{pipeline.prompt_examples} tested examples</b>.
        </p>
      ) : null}

      <footer className="foot">
        <span>Built by Rahul Jindal</span>
        <span className="row" style={{ gap: 18 }}>
          <Link href="/about">About</Link>
          <a href="https://github.com/RahulJindal2006/Property-Intelligence" target="_blank" rel="noopener noreferrer">
            Source code
          </a>
          <a href="https://www.linkedin.com/in/rahuljindal-cs/" target="_blank" rel="noopener noreferrer">
            LinkedIn
          </a>
        </span>
      </footer>
    </>
  );
}
