"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { submitIssue } from "@/lib/api";
import { notify } from "@/lib/ui";

const SEVERITIES = ["Low", "Medium", "High"];

/** Lets anyone flag an answer that looks wrong. Reports are reviewed on the Issue reports page. */
export default function ReportDialog({ question, onClose }: { question: string; onClose: () => void }) {
  const [what, setWhat] = useState("");
  const [severity, setSeverity] = useState("Medium");
  const [state, setState] = useState<"idle" | "saving" | "failed">("idle");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const save = async () => {
    setState("saving");
    try {
      await submitIssue(question, what.trim(), severity);
      notify("Report saved");
      onClose();
    } catch {
      setState("failed");
    }
  };

  // Drawn at the top of the page, not inside the answer it was opened from: an answer that has animated in
  // keeps its own layer, and a dialog left inside it is covered by the answers that follow.
  return createPortal(
    <>
      <div className="veil" onClick={onClose} />
      <form
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
        onSubmit={(e) => {
          e.preventDefault();
          if (what.trim()) save();
        }}
      >
        <div className="dialog-body">
          <div>
            <h2 className="t-h2" id="report-title">
              Report a wrong answer
            </h2>
            <p className="dim t-small" style={{ marginTop: 4 }}>
              {question}
            </p>
          </div>
          <div>
            <label className="field-label" htmlFor="report-what">
              What was wrong with it?
            </label>
            <textarea id="report-what" className="input" rows={4} autoFocus value={what} onChange={(e) => setWhat(e.target.value)} maxLength={1000} />
          </div>
          <div>
            <span className="field-label">How serious is it?</span>
            <div className="seg" role="group" aria-label="Severity">
              {SEVERITIES.map((s) => (
                <button key={s} type="button" aria-pressed={severity === s} onClick={() => setSeverity(s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
          {state === "failed" ? <p className="neg t-small">The report was not saved. Nothing was sent. Try again.</p> : null}
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={!what.trim() || state === "saving"}>
              {state === "saving" ? "Saving" : "Save report"}
            </button>
          </div>
        </div>
      </form>
    </>,
    document.body
  );
}
