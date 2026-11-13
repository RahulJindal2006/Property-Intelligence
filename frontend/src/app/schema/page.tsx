"use client";

import { Fragment, useEffect, useState } from "react";
import { getPipeline, getSchema } from "@/lib/api";
import { int, plural } from "@/lib/format";
import { useStore } from "@/lib/store";
import type { PipelineData, SchemaData, SchemaTable } from "@/lib/types";
import { schemaView } from "@/lib/ui";
import { useLoad } from "@/hooks/useClient";
import ColumnProfile from "@/components/schema/ColumnProfile";
import Diagram from "@/components/schema/Diagram";
import Icon from "@/components/ui/Icon";
import ResultTable from "@/components/ui/ResultTable";
import RunnableQuery from "@/components/ui/RunnableQuery";
import { LoadingPage, Unreachable } from "@/components/ui/State";

type Tab = "columns" | "rows" | "query";
const SOURCES = { rent_roll: "From the rent roll reports", availability: "From the unit availability reports" };

/** What a table is, in one sentence, with the rest a click away. */
function About({ text }: { text: string }) {
  const [more, setMore] = useState(false);
  const stop = text.indexOf(". ");
  const first = stop === -1 ? text : text.slice(0, stop + 1);
  return (
    <p className="view-note" style={{ maxWidth: "76ch" }}>
      {more ? text : first}{" "}
      {first.length < text.length ? (
        <button type="button" className="link" aria-expanded={more} onClick={() => setMore((v) => !v)}>
          {more ? "Less" : "More"}
        </button>
      ) : null}
    </p>
  );
}

function Schema({ schema, pipeline }: { schema: SchemaData; pipeline: PipelineData | null | undefined }) {
  const view = useStore(schemaView);
  const [filter, setFilter] = useState("");

  const table = schema.tables.find((t) => t.name === view?.table) ?? schema.tables[0];
  const tab: Tab = view?.tab ?? "columns";
  const open = view?.column ?? null;
  const key = schema.relations[0]?.on;
  const hub = schema.relations[0]?.to;
  const source = pipeline?.tables.find((t) => t.name === table.name)?.source;

  const words = filter.toLowerCase().split(/\s+/).filter(Boolean);
  const matching = (t: SchemaTable) => t.fields.filter((f) => words.every((w) => f.name.toLowerCase().includes(w) || f.note.toLowerCase().includes(w) || f.type.toLowerCase() === w));
  const fields = words.length ? matching(table) : table.fields;
  const matches = words.length ? Object.fromEntries(schema.tables.map((t) => [t.name, matching(t).length])) : null;
  const elsewhere = matches ? schema.tables.filter((t) => t.name !== table.name && matches[t.name] > 0) : [];

  // A column chosen from the search may be far down the page: bring it into view.
  useEffect(() => {
    if (!open) return;
    const row = document.getElementById(`col-${table.name}-${open}`);
    if (!row) return;
    const box = row.getBoundingClientRect();
    if (box.top < 72 || box.bottom > window.innerHeight - 160) row.scrollIntoView({ block: "center" });
  }, [table.name, open]);

  const show = (next: Tab) => schemaView.set({ table: table.name, tab: next });
  const toggle = (column: string) => schemaView.set({ table: table.name, tab: "columns", column: open === column ? undefined : column });

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-page">Schema</h1>
          <p>
            {schema.stats.tables} tables in one {schema.stats.engine} file
            {hub && key ? (
              <>
                , joined on <span className="mono">{key}</span>
              </>
            ) : null}
            . Select one.
          </p>
        </div>
        <label className="search">
          <Icon name="search" size={14} />
          <input className="input" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Find a column in any table" aria-label="Find a column in any table" />
        </label>
      </div>

      <Diagram schema={schema} active={table.name} matches={matches} onPick={(name) => schemaView.set({ table: name, tab })} />

      <section className="section" style={{ marginTop: 72 }}>
        <div className="stack" style={{ gap: 8, marginBottom: 20 }}>
          <div className="row-between wrap">
            <h2 className="t-h1 mono">{table.name}</h2>
            {source ? <span className="t-meta">{SOURCES[source]}</span> : null}
          </div>
          <About key={table.name} text={table.description} />
        </div>
        <div className="tabs" role="tablist" aria-label={`Views of ${table.name}`}>
          <button type="button" role="tab" aria-selected={tab === "columns"} onClick={() => show("columns")}>
            Columns <span className="mute num">{words.length ? `${fields.length} of ${table.fields.length}` : table.fields.length}</span>
          </button>
          <button type="button" role="tab" aria-selected={tab === "rows"} onClick={() => show("rows")}>
            First rows
          </button>
          <button type="button" role="tab" aria-selected={tab === "query"} onClick={() => show("query")}>
            Example query
          </button>
        </div>

        {tab === "columns" ? (
          <>
            <div className="table-wrap">
              <table className="table columns">
                <thead>
                  <tr>
                    <th>Column</th>
                    <th className="tiny-hide">Type</th>
                    <th className="tiny-hide">What it holds</th>
                    <th aria-label="Profile" />
                  </tr>
                </thead>
                <tbody>
                  {fields.map((f) => {
                    const isOpen = open === f.name;
                    return (
                      <Fragment key={f.name}>
                        <tr id={`col-${table.name}-${f.name}`} className="clickable" data-active={isOpen} onClick={() => toggle(f.name)}>
                          <td className="nowrap">
                            <button
                              type="button"
                              className="mono"
                              style={{ fontWeight: 500 }}
                              aria-expanded={isOpen}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggle(f.name);
                              }}
                            >
                              {f.name}
                            </button>
                            {f.name === key ? (
                              <span className="tag tag-blue" style={{ marginLeft: 8 }}>
                                Join key
                              </span>
                            ) : null}
                            {/* on a phone the note sits under the name instead of in a column of its own */}
                            <span className="tiny-show col-note">{f.note}</span>
                          </td>
                          <td className="mono mute tiny-hide" style={{ fontSize: 12 }}>
                            {f.type}
                          </td>
                          <td className="dim tiny-hide">{f.note}</td>
                          <td className="r mute">
                            <Icon name={isOpen ? "chevron-up" : "chevron-down"} size={14} />
                          </td>
                        </tr>
                        {isOpen ? (
                          <tr className="profile-row">
                            <td colSpan={4}>
                              <ColumnProfile table={table.name} field={f} />
                            </td>
                          </tr>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {fields.length === 0 ? (
              <div className="empty">
                No column in <span className="mono">{table.name}</span> matches &ldquo;{filter}&rdquo;.
                {elsewhere.length ? (
                  <span className="row wrap" style={{ justifyContent: "center", marginTop: 10 }}>
                    {elsewhere.map((t) => (
                      <button key={t.name} type="button" className="btn btn-sm" onClick={() => schemaView.set({ table: t.name })}>
                        {plural(matches?.[t.name] ?? 0, "match", "matches")} in <span className="mono">{t.name}</span>
                      </button>
                    ))}
                  </span>
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}

        {tab === "rows" ? (
          <>
            <ResultTable rows={table.preview} compact />
            <p className="t-meta" style={{ marginTop: 12 }}>
              The first {table.preview.length} of {int(table.rows)} rows, as stored. An empty cell is NULL.
            </p>
          </>
        ) : null}

        {tab === "query" ? (
          <div style={{ paddingTop: 20 }}>
            <RunnableQuery key={table.name} sql={table.example_query} label="A query this table is good for" />
          </div>
        ) : null}
      </section>
    </>
  );
}

export default function SchemaPage() {
  const schema = useLoad(getSchema);
  const pipeline = useLoad(getPipeline);
  if (schema === undefined) return <LoadingPage rows={2} />;
  if (!schema) return <Unreachable what="The schema" />;
  return <Schema schema={schema} pipeline={pipeline} />;
}
