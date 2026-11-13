"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { getIssues, resolveIssue } from "@/lib/api";
import { int, longDate } from "@/lib/format";
import { ask, mode } from "@/lib/runs";
import type { IssueResponse, IssuesListResponse } from "@/lib/types";
import { notify } from "@/lib/ui";
import Icon from "@/components/ui/Icon";
import Stat from "@/components/ui/Stat";

/** "2026-03-11 23:24:02" to "11 Mar 2026". Anything that is not a date shows as nothing. */
const day = (stamp: string | null | undefined) => (stamp && /^\d{4}-\d{2}-\d{2}/.test(stamp) ? longDate(stamp.slice(0, 10)) : "");
const SEVERITY: Record<string, string> = { High: "tag tag-red", Medium: "tag", Low: "tag tag-line" };

function Reports({ issues, resolved, busy, onResolve }: { issues: IssueResponse[]; resolved?: boolean; busy: number | null; onResolve: (id: number) => void }) {
  const router = useRouter();
  if (!issues.length) return <div className="empty">{resolved ? "Nothing has been resolved yet." : "No open reports. Reports come from the link under any answer."}</div>;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Reported</th>
            <th>Severity</th>
            <th>Question asked</th>
            <th>What went wrong</th>
            <th className={resolved ? undefined : "r"}>{resolved ? "Resolved" : ""}</th>
          </tr>
        </thead>
        <tbody>
          {issues.map((i) => (
            <tr key={`${i.id}-${i.timestamp}`}>
              <td className="nowrap num">{day(i.timestamp)}</td>
              <td>
                <span className={SEVERITY[i.severity] ?? "tag"}>{i.severity}</span>
              </td>
              <td style={{ minWidth: 220 }}>{i.question}</td>
              <td className="dim" style={{ minWidth: 220 }}>
                {i.what_went_wrong}
              </td>
              {resolved ? (
                <td className="nowrap num">{day(i.resolved_at)}</td>
              ) : (
                <td className="r nowrap">
                  <span className="row" style={{ justifyContent: "flex-end", gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      title="Ask this question again, to see whether the answer is fixed"
                      onClick={() => {
                        mode.set("ask");
                        ask(i.question);
                        router.push("/chat");
                      }}
                    >
                      Ask again
                    </button>
                    <button type="button" className="btn btn-sm" disabled={busy === i.id} onClick={() => onResolve(i.id)}>
                      {busy === i.id ? "Saving" : "Mark resolved"}
                    </button>
                  </span>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function IssuesPage() {
  const [password, setPassword] = useState("");
  const [data, setData] = useState<IssuesListResponse | null>(null);
  const [problem, setProblem] = useState<"" | "password" | "unreachable" | "resolve">("");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);
  const [tab, setTab] = useState<"open" | "resolved">("open");

  const open = async () => {
    setLoading(true);
    setProblem("");
    try {
      setData(await getIssues(password));
    } catch (e) {
      setProblem(e instanceof Error && e.message === "Invalid password" ? "password" : "unreachable");
    } finally {
      setLoading(false);
    }
  };

  const resolve = async (id: number) => {
    setBusy(id);
    setProblem("");
    try {
      await resolveIssue(id, password);
      setData(await getIssues(password));
      notify("Marked resolved");
    } catch {
      setProblem("resolve");
    } finally {
      setBusy(null);
    }
  };

  if (!data) {
    return (
      <div className="gate">
        <span className="step-icon">
          <Icon name="lock" />
        </span>
        <div>
          <h1 className="t-page">Issue reports</h1>
          <p className="dim" style={{ marginTop: 6 }}>
            Anyone can flag an answer that looks wrong, from the link under it. Reading the reports takes the admin password.
          </p>
        </div>
        <form
          className="stack"
          style={{ gap: 14 }}
          onSubmit={(e) => {
            e.preventDefault();
            if (password) open();
          }}
        >
          <div>
            <label className="field-label" htmlFor="admin-password">
              Admin password
            </label>
            <input id="admin-password" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {problem === "password" ? (
            <div className="note note-red" role="alert">
              <Icon name="alert" />
              <div>
                <b>That password was not accepted.</b> The reports also stay locked until <span className="mono">ADMIN_PASSWORD</span> is set on the server.
              </div>
            </div>
          ) : null}
          {problem === "unreachable" ? (
            <div className="note note-red" role="alert">
              <Icon name="alert" />
              <div>
                <b>The reports could not load.</b> The API did not respond. Try again in a moment.
              </div>
            </div>
          ) : null}
          <div>
            <button type="submit" className="btn btn-primary" disabled={!password || loading}>
              {loading ? "Opening" : "Open the reports"}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <>
      <div className="section-head" style={{ alignItems: "center" }}>
        <div>
          <h1 className="t-page">Issue reports</h1>
          <p>Answers people flagged as wrong. Ask one again to see whether it is fixed, then mark it resolved.</p>
        </div>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setData(null);
            setPassword("");
          }}
        >
          <Icon name="lock" size={14} />
          Lock
        </button>
      </div>

      <div className="cells cells-4">
        <Stat label="Open" value={int(data.open_count)} note={`${int(data.total)} reported in all`} />
        <Stat label="High severity" value={int(data.high_count)} tone={data.high_count ? "red" : undefined} note="Open" />
        <Stat label="Medium severity" value={int(data.medium_count)} note="Open" />
        <Stat label="Low severity" value={int(data.low_count)} note="Open" />
      </div>

      {problem === "resolve" ? (
        <div className="note note-red" role="alert" style={{ marginTop: 16 }}>
          <Icon name="alert" />
          <div>
            <b>That report was not updated.</b> Nothing changed. Try marking it again.
          </div>
        </div>
      ) : null}

      <div className="panel" style={{ marginTop: 20, overflow: "hidden" }}>
        <div className="tabs" role="tablist" aria-label="Reports" style={{ padding: "0 4px" }}>
          <button type="button" role="tab" aria-selected={tab === "open"} onClick={() => setTab("open")}>
            Open <span className="mute num">{data.open_issues.length}</span>
          </button>
          <button type="button" role="tab" aria-selected={tab === "resolved"} onClick={() => setTab("resolved")}>
            Resolved <span className="mute num">{data.resolved_issues.length}</span>
          </button>
        </div>
        {tab === "open" ? <Reports issues={[...data.open_issues].reverse()} busy={busy} onResolve={resolve} /> : <Reports issues={[...data.resolved_issues].reverse()} resolved busy={busy} onResolve={resolve} />}
      </div>
    </>
  );
}
