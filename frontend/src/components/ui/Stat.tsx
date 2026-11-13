"use client";

import { useRouter } from "next/navigation";
import { editInConsole, runSql } from "@/lib/runs";
import Icon from "./Icon";
import Popover from "./Popover";
import SqlBlock from "./SqlBlock";

/** A button that shows the query behind a figure, and can run it in the SQL console. */
export function Source({ sql, what }: { sql: string; what: string }) {
  const router = useRouter();
  return (
    <Popover
      width={420}
      trigger={(props) => (
        <button type="button" className="btn btn-ghost btn-sm src" style={{ height: 22, padding: "0 5px", gap: 4, fontSize: 12 }} title={`The query behind ${what}`} {...props}>
          <Icon name="code" size={13} />
          SQL
        </button>
      )}
    >
      {(close) => (
        <div className="stack" style={{ padding: 12, gap: 10 }}>
          <div className="t-meta">The query behind {what}</div>
          <SqlBlock sql={sql} />
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                close();
                editInConsole(sql);
                runSql(sql);
                router.push("/chat");
              }}
            >
              <Icon name="play" size={12} />
              Run it in the console
            </button>
          </div>
        </div>
      )}
    </Popover>
  );
}

/** One headline figure. `sql` adds a button that shows where the number comes from. */
export default function Stat({
  label,
  value,
  note,
  sql,
  tone,
  children,
}: {
  label: string;
  value: React.ReactNode;
  note?: React.ReactNode;
  sql?: string;
  tone?: "red";
  children?: React.ReactNode;
}) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      {sql ? (
        <span className="stat-src">
          <Source sql={sql} what={label.toLowerCase()} />
        </span>
      ) : null}
      <div className={`stat-value${tone === "red" ? " neg" : ""}`}>{value}</div>
      {note ? <div className="stat-note">{note}</div> : null}
      {children}
    </div>
  );
}
