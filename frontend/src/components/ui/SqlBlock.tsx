"use client";

import { highlightSql, layoutSql } from "@/lib/sql";
import { notify } from "@/lib/ui";
import Icon from "./Icon";

export async function copyText(text: string, done = "Copied") {
  try {
    await navigator.clipboard.writeText(text);
    notify(done);
  } catch {
    notify("Copying is blocked here. Select the text instead.");
  }
}

/** A read-only query, laid out one clause per line and coloured. */
export default function SqlBlock({ sql, label, actions }: { sql: string; label?: string; actions?: React.ReactNode }) {
  const text = layoutSql(sql);
  return (
    <div>
      {label || actions ? (
        <div className="sql-head">
          <span>{label}</span>
          <span className="row" style={{ gap: 4 }}>
            {actions}
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => copyText(sql, "Query copied")}>
              <Icon name="copy" size={14} />
              Copy
            </button>
          </span>
        </div>
      ) : null}
      <pre className="sql" dangerouslySetInnerHTML={{ __html: highlightSql(text) }} />
    </div>
  );
}
