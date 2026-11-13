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
      <div className="section-head" style={{ alignItems: "center" }}>
        <div>
          <h1 className="t-page">Schema</h1>
          <p>
            {schema.stats.tables} tables, {schema.stats.total_columns} columns and {int(schema.stats.total_rows)} rows in one {schema.stats.engine} file.
            {hub && key ? (
              <>
                {" "}
                The other {schema.stats.tables - 1} join to <span className="mono">{hub}</span> on <span className="mono">{key}</span>, the ledger&apos;s short code.
              </>
            ) : null}
          </p>
        </div>
        <label className="search" style={{ width: 260 }}>
          <Icon name="search" size={14} />
          <input className="input" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Find a column in any table" aria-label="Find a column in any table" />
        </label>
      </div>

      <div className="panel">
        <div className="panel-body">
          <Diagram schema={schema} active={table.name} matches={matches} onPick={(name) => schemaView.set({ table: name, tab })} />
        </div>
      </div>

      <div className="panel" style={{ marginTop: 16, overflow: "hidden" }}>
        <div style={{ padding: "16px 16px 4px" }}>
          <div className="row-between wrap">
            <h2 className="t-h2 mono">{table.name}</h2>
            {source ? <span className="t-meta">{SOURCES[source]}</span> : null}
          </div>
          <p className="dim" style={{ marginTop: 6, maxWidth: "84ch" }}>
            {table.description}
          </p>
        </div>
        <div className="tabs" role="tablist" aria-label={`Views of ${table.name}`} style={{ padding: "0 4px" }}>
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
                    <th>Type</th>
                    <th>What it holds</th>
                    <th>Example</th>
                    <th aria-label="Profile" />
                  </tr>
                </thead>
                <tbody>
                  {fields.map((f) => {
                    const isOpen = open === f.name;
                    const values = table.preview.map((r) => r[f.name]).filter((v) => v !== null && v !== undefined && v !== "");
                    const example = values.find((v) => v !== 0) ?? values[0]; // a zero says less about a column than any other value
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
                          </td>
                          <td>
                            <span className="tag tag-line mono">{f.type}</span>
                          </td>
                          <td className="dim">{f.note}</td>
                          <td className="mono mute example">{example === undefined ? "" : String(example)}</td>
                          <td className="r mute">
                            <Icon name={isOpen ? "chevron-up" : "chevron-down"} size={14} />
                          </td>
                        </tr>
                        {isOpen ? (
                          <tr className="profile-row">
                            <td colSpan={5}>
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
            ) : (
              <div className="panel-foot">
                <span>Select a column to count what it holds.</span>
              </div>
            )}
          </>
        ) : null}

        {tab === "rows" ? (
          <>
            <ResultTable rows={table.preview} compact />
            <div className="panel-foot">
              <span>
                The first {table.preview.length} of {int(table.rows)} rows, as stored. An empty cell is NULL.
              </span>
            </div>
          </>
        ) : null}

        {tab === "query" ? (
          <div className="panel-body">
            <RunnableQuery key={table.name} sql={table.example_query} label="A query this table is good for" />
          </div>
        ) : null}
      </div>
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
