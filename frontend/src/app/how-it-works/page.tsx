"use client";

import Link from "next/link";
import { useState } from "react";
import { getPipeline } from "@/lib/api";
import { int, modelName } from "@/lib/format";
import type { PipelineData } from "@/lib/types";
import { useLoad } from "@/hooks/useClient";
import Cleaning from "@/components/how/Cleaning";
import Guards from "@/components/how/Guards";
import Icon from "@/components/ui/Icon";
import { LoadingPage, Unreachable } from "@/components/ui/State";

const REPO = "https://github.com/RahulJindal2006/Property-Intelligence";

// Four parts, one on screen at a time.
const TABS = [
  { key: "clean", label: "Cleaning" },
  { key: "answer", label: "Answering" },
  { key: "guard", label: "Guards" },
  { key: "check", label: "Checks" },
] as const;
type Tab = (typeof TABS)[number]["key"];

function HowItWorks({ pipeline }: { pipeline: PipelineData }) {
  const [tab, setTab] = useState<Tab>("clean");
  const { reports, tables, limits } = pipeline;
  const rows = tables.reduce((n, t) => n + t.rows, 0);

  const steps: { who: string; title: string; text: string }[] = [
    { who: "Model", title: "Sort the message", text: "Is it a question about the data, or conversation? Conversation gets a short reply and stops here." },
    { who: "Model", title: "Write the query", text: `One SELECT, written from the table definitions, a set of rules and ${pipeline.prompt_examples} worked examples.` },
    { who: "Code", title: "Check the query", text: "A single SELECT or nothing. Anything that could write is refused before it reaches the database." },
    { who: "SQLite", title: "Run it", text: `On a read-only connection. Stopped after ${limits.seconds} seconds, cut at ${int(limits.rows)} rows.` },
    { who: "Model", title: "Summarise", text: `A sentence or two, written from the first ${limits.summary_rows} rows. The table on screen is the full result.` },
  ];

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-page">How it works</h1>
          <p>From an Excel report to an answer you can check.</p>
        </div>
        <a className="btn" href={REPO} target="_blank" rel="noopener noreferrer">
          Read the code
          <Icon name="external" size={14} />
        </a>
      </div>

      <div className="tabs page-tabs" role="tablist" aria-label="Parts of the pipeline" style={{ marginTop: 0 }}>
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="tab-body" key={tab}>
        {tab === "clean" ? (
          <div className="view">
            <p className="view-lede">
              <span>
                <b>{reports.rent_roll + reports.availability} Excel reports</b> become <b>{int(rows)} rows</b> in {tables.length} tables. This is the top of one of them.
              </span>
            </p>
            {pipeline.sample ? <Cleaning sample={pipeline.sample} /> : <p className="view-note">The sample report is not available here.</p>}
          </div>
        ) : tab === "answer" ? (
          <div className="view">
            <p className="view-lede">
              <span>
                <b>Three model calls and one query.</b> {modelName(pipeline.model)} writes the SQL and the summary through LangChain. Code decides what may run.
              </span>
            </p>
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
            <div>
              <Link href="/chat" className="btn">
                Ask a question
              </Link>
            </div>
          </div>
        ) : tab === "guard" ? (
          <Guards />
        ) : (
          <div className="view">
            <div className="view-head">
              <p className="view-lede">
                <span>
                  <b>{pipeline.checks.length} automated checks</b> keep the chat, the dashboard and the guards in agreement
                </span>
              </p>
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
          </div>
        )}
      </div>
    </>
  );
}

export default function HowItWorksPage() {
  const pipeline = useLoad(getPipeline);
  if (pipeline === undefined) return <LoadingPage />;
  if (!pipeline) return <Unreachable what="This page" />;
  return <HowItWorks pipeline={pipeline} />;
}
