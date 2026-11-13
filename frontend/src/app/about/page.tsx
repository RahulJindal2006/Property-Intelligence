"use client";

import Image from "next/image";
import Link from "next/link";
import { useLoad } from "@/hooks/useClient";
import { getPipeline } from "@/lib/api";
import { modelName } from "@/lib/format";
import Icon, { type IconName } from "@/components/ui/Icon";
import { copyText } from "@/components/ui/SqlBlock";

const REPO = "https://github.com/RahulJindal2006/Property-Intelligence";
const EMAIL = "jind3091@mylaurier.ca";

const LINKS: { icon: IconName; label: string; text: string; href: string }[] = [
  { icon: "about", label: "LinkedIn", text: "linkedin.com/in/rahuljindal-cs", href: "https://www.linkedin.com/in/rahuljindal-cs/" },
  { icon: "code", label: "GitHub", text: "github.com/RahulJindal2006", href: "https://github.com/RahulJindal2006" },
];

/** What it is built with. The model is whichever one the server is set up to call, so it is asked for. */
const stack = (model?: string): [string, string][] => [
  ["Interface", "Next.js 16, React 19, TypeScript, Tailwind CSS 4, Recharts"],
  ["API", "FastAPI on Python"],
  ["Language model", model ? `${modelName(model)} through LangChain` : "Claude or GPT through LangChain"],
  ["Database", "SQLite"],
  ["Extract and load", "Pandas and openpyxl"],
];

// The files worth opening first, for anyone reading the code.
const FILES: { path: string; what: string }[] = [
  { path: "script.py", what: "Reads the Excel reports and builds the database." },
  { path: "backend/app/services/sql_execution.py", what: "The guards every query passes through." },
  { path: "backend/app/services/portfolio.py", what: "Every dashboard figure, with the query that reproduces it." },
  { path: "backend/app/prompts/sql_prompt.yaml", what: "The rules and worked examples the model writes SQL from." },
  { path: "backend/tests/test_queries.py", what: "The checks that keep the chat and the dashboard in agreement." },
];

export default function AboutPage() {
  const model = useLoad(getPipeline)?.model;
  return (
    <>
      <div className="about">
        <div className="about-text">
          <h1 className="t-page">A replica of production work</h1>
          <p>
            In my previous role as a software engineer, I was given raw Excel rent roll files and asked to extract as much data as possible: building CSV reports, structured databases, and ultimately AI-powered SQL chatbots
            that let non-technical team members query property data in plain English.
          </p>
          <p>This project recreates that entire pipeline end to end using sample data, so you can see exactly how the process works.</p>
          <div className="row wrap" style={{ marginTop: 6 }}>
            <Link href="/chat" className="btn btn-primary">
              Ask the data a question
            </Link>
            <Link href="/how-it-works" className="btn">
              See how it works
            </Link>
          </div>
        </div>

        <div className="panel" style={{ overflow: "hidden" }}>
          <div className="person-head">
            <Image src="/Profile.png" alt="Rahul Jindal" width={64} height={64} />
            <div>
              <b>Rahul Jindal</b>
              <p>Computer Science and Business Administration, Wilfrid Laurier University</p>
            </div>
          </div>
          {LINKS.map((l) => (
            <a key={l.label} className="linkrow" href={l.href} target="_blank" rel="noopener noreferrer">
              <Icon name={l.icon} />
              <span>
                <b>{l.label}</b>
                <small>{l.text}</small>
              </span>
              <Icon name="external" size={14} />
            </a>
          ))}
          <div className="linkrow">
            <Icon name="mail" />
            <a href={`mailto:${EMAIL}`}>
              <b>Email</b>
              <small>{EMAIL}</small>
            </a>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => copyText(EMAIL, "Email address copied")}>
              <Icon name="copy" size={14} />
              Copy
            </button>
          </div>
        </div>
      </div>

      <section className="section about-more">
        <div>
          <div className="section-head">
            <h2 className="t-h2">Where to look in the code</h2>
            <a className="btn btn-sm" href={REPO} target="_blank" rel="noopener noreferrer">
              The whole repository
              <Icon name="external" size={13} />
            </a>
          </div>
          <div className="panel" style={{ overflow: "hidden" }}>
            {FILES.map((f) => (
              <a key={f.path} className="linkrow" href={`${REPO}/blob/main/${f.path}`} target="_blank" rel="noopener noreferrer">
                <Icon name="file" />
                <span>
                  <b className="mono">{f.path}</b>
                  <small>{f.what}</small>
                </span>
                <Icon name="external" size={14} />
              </a>
            ))}
          </div>
        </div>

        <div>
          <div className="section-head">
            <h2 className="t-h2">Built with</h2>
          </div>
          <div className="panel" style={{ overflow: "hidden" }}>
            <table className="table">
              <tbody>
                {stack(model).map(([part, tools]) => (
                  <tr key={part}>
                    <td className="nowrap" style={{ fontWeight: 500 }}>
                      {part}
                    </td>
                    <td className="dim">{tools}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </>
  );
}
