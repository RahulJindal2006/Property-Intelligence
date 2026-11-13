"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getDashboard, getExamples, getPipeline, getSchema } from "@/lib/api";
import { duration, int, longDate, moneyShort, pct, plural } from "@/lib/format";
import { STARTERS } from "@/lib/questions";
import { ask, mode } from "@/lib/runs";
import { tablesRead } from "@/lib/sql";
import type { Example } from "@/lib/types";
import { useLoad } from "@/hooks/useClient";
import Skyline from "@/components/charts/Skyline";
import Icon, { type IconName } from "@/components/ui/Icon";
import ResultTable from "@/components/ui/ResultTable";
import SqlBlock from "@/components/ui/SqlBlock";
import Stat from "@/components/ui/Stat";
import { Skeleton, Unreachable } from "@/components/ui/State";

const PLACEHOLDER = "Which properties have the lowest occupancy?";

/** Three real questions, each with its query and the rows it returns right now. */
function Demo({ examples, onAsk }: { examples: Example[]; onAsk: (q: string) => void }) {
  const [pick, setPick] = useState(0);
  const example = examples[pick];
  const numericColumn = Object.keys(example.rows[0] ?? {}).reverse().find((c) => typeof example.rows[0][c] === "number");
  return (
    <div className="panel demo">
      <div className="panel-head">
        <div className="seg" role="tablist" aria-label="Worked examples">
          {examples.map((e, i) => (
            <button key={e.label} type="button" role="tab" aria-selected={i === pick} onClick={() => setPick(i)}>
              {e.label}
            </button>
          ))}
        </div>
        <span className="t-meta hide-phone">Live results</span>
      </div>
      <div className="demo-body" key={pick}>
        <div className="demo-q">
          <span className="tag">Question</span>
          {example.question}
        </div>
        <SqlBlock sql={example.sql} />
        <div className="panel" style={{ borderRadius: 8 }}>
          <ResultTable rows={example.rows} bars={numericColumn} compact />
        </div>
      </div>
      <div className="panel-foot">
        <span>
          {plural(example.rows.length, "row")} from <span className="mono">{tablesRead(example.sql).join(", ")}</span> in {duration(example.ms)}
        </span>
        <button type="button" className="btn btn-sm" onClick={() => onAsk(example.question)}>
          Ask this yourself
          <Icon name="arrow-right" size={14} />
        </button>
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
  const steps: { icon: IconName; title: string; figure: string; text: string }[] = [
    { icon: "file", title: "Extract", figure: reports ? `${reports} reports` : "Excel reports", text: "Two per ledger: a rent roll with lease charges and a unit availability report." },
    { icon: "refresh", title: "Clean", figure: charges ? `${int(charges.rows)} charge lines` : "Pandas", text: "Titles, blank lines and totals come out. Each charge becomes a row that knows its resident." },
    { icon: "schema", title: "Load", figure: schema ? `${schema.stats.tables} tables` : "SQLite", text: schema ? `${schema.stats.total_columns} columns and ${int(schema.stats.total_rows)} rows in one SQLite file.` : "One SQLite file." },
    { icon: "ask", title: "Ask", figure: pipeline ? `${pipeline.prompt_examples} tested examples` : "Tested examples", text: "A model writes the SQL from examples that are run as tests. A read-only connection runs it." },
  ];

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <h1 className="t-display">Ask the rent roll anything.</h1>
          <p className="t-lede">Fifty Excel rent-roll reports, cleaned into one database you can question in plain English. Every answer shows the SQL behind it.</p>
          <div className="stack" style={{ gap: 12 }}>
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
              <span>Try</span>
              {STARTERS.slice(1).map((q) => (
                <button key={q} type="button" onClick={() => send(q)}>
                  {q}
                </button>
              ))}
            </div>
          </div>
          {data ? (
            <dl className="facts">
              <div>
                <dt>Units</dt>
                <dd>{int(data.kpis.units)}</dd>
              </div>
              <div>
                <dt>Properties</dt>
                <dd>{data.kpis.properties}</dd>
              </div>
              <div>
                <dt>Occupied</dt>
                <dd>{pct(data.kpis.occupancy)}</dd>
              </div>
              <div>
                <dt>Billed a month</dt>
                <dd>{moneyShort(data.revenue.net)}</dd>
              </div>
            </dl>
          ) : null}
        </div>
        {examples === undefined ? <Skeleton height={420} /> : examples && examples.length ? <Demo examples={examples} onAsk={send} /> : <Unreachable what="The worked examples" />}
      </section>

      {data === null ? (
        <section className="section">
          <Unreachable what="The portfolio" />
        </section>
      ) : data ? (
        <section className="section">
          <div className="section-head">
            <div>
              <h2 className="t-h1">The portfolio on {longDate(data.as_of)}</h2>
              <p>Every square is one unit. Vacancy sits on the top floors. Select a building for its details.</p>
            </div>
            <Link href="/dashboard" className="btn">
              Open the dashboard
              <Icon name="arrow-right" size={14} />
            </Link>
          </div>
          <div className="cells cells-4" style={{ marginBottom: 16 }}>
            <Stat label="Occupancy" value={pct(data.kpis.occupancy)} note={`${int(data.kpis.occupied)} of ${int(data.kpis.units)} units`} sql={data.sources.occupancy} />
            <Stat label="Vacant units" value={int(data.kpis.vacant)} note={`${data.status.find((s) => s.key === "vacant_rented")?.units ?? 0} already leased`} sql={data.sources.vacant} tone="red" />
            <Stat label="On notice" value={int(data.kpis.on_notice)} note="Occupied, resident leaving" sql={data.sources.on_notice} />
            <Stat label="Leases ending in 90 days" value={int(data.expirations.count)} note={`Counted from ${longDate(data.as_of)}`} sql={data.sources.expiring} />
          </div>
          <div className="panel">
            <div className="panel-body">
              <Skyline properties={data.properties} status={data.status} />
            </div>
          </div>
        </section>
      ) : (
        <section className="section">
          <Skeleton height={420} />
        </section>
      )}

      <section className="section">
        <div className="section-head">
          <div>
            <h2 className="t-h1">From a spreadsheet to an answer</h2>
            <p>The same four steps I used on the job, rebuilt end to end on sample data.</p>
          </div>
          <Link href="/how-it-works" className="btn">
            See how it works
            <Icon name="arrow-right" size={14} />
          </Link>
        </div>
        <div className="cells steps">
          {steps.map((s) => (
            <div key={s.title} className="step">
              <span className="step-icon">
                <Icon name={s.icon} />
              </span>
              <b>{s.title}</b>
              <strong>{s.figure}</strong>
              <p>{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="foot">
        <span>Built by Rahul Jindal, Computer Science and Business Administration at Wilfrid Laurier University.</span>
        <span className="row" style={{ gap: 18 }}>
          <Link href="/about">About this project</Link>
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
