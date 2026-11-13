"use client";

import Link from "next/link";
import { getPipeline, getSchema } from "@/lib/api";
import { int, modelName } from "@/lib/format";
import type { PipelineData, SchemaData } from "@/lib/types";
import { useLoad } from "@/hooks/useClient";
import Cleaning from "@/components/how/Cleaning";
import Guards from "@/components/how/Guards";
import Icon, { type IconName } from "@/components/ui/Icon";
import { LoadingPage, Unreachable } from "@/components/ui/State";

const REPO = "https://github.com/RahulJindal2006/Property-Intelligence";

function HowItWorks({ pipeline, schema }: { pipeline: PipelineData; schema: SchemaData | null | undefined }) {
  const { reports, tables, limits } = pipeline;
  const rows = tables.reduce((n, t) => n + t.rows, 0);
  const columns = tables.reduce((n, t) => n + t.columns, 0);
  const key = schema?.relations[0]?.on;

  const flow: { icon: IconName; name: string; figure: string; text: string }[] = [
    { icon: "file", name: "Excel reports", figure: `${reports.rent_roll + reports.availability} files`, text: `${reports.rent_roll} rent rolls and ${reports.availability} unit availability reports, one pair per ledger.` },
    { icon: "refresh", name: "script.py", figure: `${int(rows)} rows`, text: "Pandas strips the report layout and keeps the data." },
    { icon: "schema", name: "SQLite", figure: `${tables.length} tables`, text: `${columns} columns in one file${key ? `, joined on ${key}` : ""}.` },
    { icon: "shield", name: "FastAPI", figure: "Read-only", text: `One SELECT at a time, stopped after ${limits.seconds} seconds, cut at ${int(limits.rows)} rows.` },
    { icon: "ask", name: "Language model", figure: `${pipeline.prompt_examples} examples`, text: `${modelName(pipeline.model)} writes the SQL and the summary, through LangChain.` },
  ];

  const steps: { who: string; title: string; text: string }[] = [
    { who: "Model", title: "Sort the message", text: "Is it a question about the data, or conversation? Conversation gets a short reply and stops here." },
    { who: "Model", title: "Write the query", text: `One SELECT, written from the table definitions, a set of rules and ${pipeline.prompt_examples} worked examples.` },
    { who: "Code", title: "Check the query", text: "A single SELECT or nothing. Anything that could write is refused before it reaches the database." },
    { who: "SQLite", title: "Run it", text: `On a read-only connection. Stopped after ${limits.seconds} seconds, cut at ${int(limits.rows)} rows.` },
    { who: "Model", title: "Summarise", text: `A sentence or two, written from the first ${limits.summary_rows} rows. The table on screen is the full result.` },
  ];

  return (
    <>
      <div className="section-head">
        <div>
          <h1 className="t-page">How it works</h1>
          <p>What happens to a report before you can question it, and to a question before it is answered.</p>
        </div>
        <span className="row">
          <a className="btn" href={REPO} target="_blank" rel="noopener noreferrer">
            Read the code
            <Icon name="external" size={14} />
          </a>
          <Link href="/chat" className="btn btn-primary">
            Ask a question
          </Link>
        </span>
      </div>

      <div className="cells steps flow">
        {flow.map((f) => (
          <div key={f.name} className="step">
            <span className="step-icon">
              <Icon name={f.icon} />
            </span>
            <b>{f.name}</b>
            <strong>{f.figure}</strong>
            <p>{f.text}</p>
          </div>
        ))}
      </div>

      {pipeline.sample ? (
        <section className="section">
          <div className="section-head">
            <div>
              <h2 className="t-h1">From a report to rows</h2>
              <p>The top of one real rent roll, and what the script makes of it. Point at a row to follow it across.</p>
            </div>
          </div>
          <Cleaning sample={pipeline.sample} />
        </section>
      ) : null}

      <section className="section">
        <div className="section-head">
          <div>
            <h2 className="t-h1">From a question to an answer</h2>
            <p>Three model calls and one query. Code decides what is allowed to run, not the model.</p>
          </div>
        </div>
        <div className="asking">
          <ol className="timeline">
            {steps.map((s) => (
              <li key={s.title}>
                <div>
                  <span className="row" style={{ gap: 8 }}>
                    <b>{s.title}</b>
                    <span className="tag">{s.who}</span>
                  </span>
                  <p>{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <Guards />
        </div>
      </section>

      {pipeline.checks.length ? (
        <section className="section">
          <div className="section-head">
            <div>
              <h2 className="t-h1">{pipeline.checks.length} automated checks</h2>
              <p>
                They keep the chat, the dashboard and the guards from drifting apart, and need no API key: <span className="mono nowrap">python -m pytest tests</span>.
              </p>
            </div>
            <a className="btn" href={`${REPO}/blob/main/backend/tests/test_queries.py`} target="_blank" rel="noopener noreferrer">
              Read the tests
              <Icon name="external" size={14} />
            </a>
          </div>
          <ul className="checks">
            {pipeline.checks.map((c) => (
              <li key={c}>
                <Icon name="check" size={15} />
                {c}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

export default function HowItWorksPage() {
  const pipeline = useLoad(getPipeline);
  const schema = useLoad(getSchema);
  if (pipeline === undefined) return <LoadingPage />;
  if (!pipeline) return <Unreachable what="This page" />;
  return <HowItWorks pipeline={pipeline} schema={schema} />;
}
