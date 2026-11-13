// The Ask page's history: every question or query run in this visit, and how far each has got.
// It lives outside the page so a run started from the overview or the search bar is still there on arrival.
import { askQuestion, runQuery } from "./api";
import { createStore } from "./store";
import type { ChatError, ConversationExchange, Row } from "./types";

export interface Run {
  id: number;
  /** "ask" is a question in plain English; "sql" is a query typed into the console. */
  kind: "ask" | "sql";
  question: string;
  status: "running" | "done";
  intent?: "DATA" | "CHAT";
  sql?: string;
  rows?: Row[];
  truncated?: boolean;
  /** How long the database took, as the server measured it. */
  queryMs?: number;
  answer?: string;
  error?: ChatError;
  /** Milliseconds after the question was sent at which each step finished, as seen from the browser. */
  at: { intent?: number; sql?: number; rows?: number; done?: number };
}

export const runs = createStore<Run[]>([]);
/** Which input the Ask page shows: plain English or SQL. A link elsewhere can switch it before arriving. */
export const mode = createStore<"ask" | "sql">("ask");
/** Text waiting to be put in the SQL box, for "edit this query". */
export const draftSql = createStore<string>("");

let nextId = 1;
const patch = (id: number, change: (run: Run) => Partial<Run>) => runs.set((list) => list.map((r) => (r.id === id ? { ...r, ...change(r) } : r)));
export const isRunning = () => runs.get().some((r) => r.status === "running");

function start(kind: Run["kind"], question: string, extra: Partial<Run> = {}): { id: number; elapsed: () => number } {
  const id = nextId++;
  const began = performance.now();
  runs.set((list) => [...list, { id, kind, question, status: "running", at: {}, ...extra }]);
  return { id, elapsed: () => Math.round(performance.now() - began) };
}

/** Ask in plain English. The last three finished questions go along as context. */
export async function ask(question: string): Promise<void> {
  const text = question.trim();
  if (!text || isRunning()) return;
  const history: ConversationExchange[] = runs
    .get()
    .filter((r) => r.kind === "ask" && r.status === "done" && r.answer && !r.error)
    .slice(-3)
    .map((r) => ({ question: r.question, answer: r.answer as string }));
  const { id, elapsed } = start("ask", text);
  let answered = false;
  try {
    await askQuestion(text, history, (event) => {
      if (event.type === "intent") patch(id, (r) => ({ intent: event.intent, at: { ...r.at, intent: elapsed() } }));
      else if (event.type === "sql") patch(id, (r) => ({ sql: event.sql, at: { ...r.at, sql: elapsed() } }));
      else if (event.type === "rows") patch(id, (r) => ({ rows: event.data, truncated: event.truncated, queryMs: event.ms, at: { ...r.at, rows: elapsed() } }));
      else {
        answered = true;
        patch(id, (r) => ({
          status: "done",
          intent: event.intent,
          answer: event.answer,
          error: event.error,
          sql: event.sql_query ?? r.sql,
          rows: event.data ?? r.rows,
          at: { ...r.at, done: elapsed() },
        }));
      }
    });
    if (!answered) throw new Error("no answer");
  } catch {
    patch(id, (r) => ({ status: "done", error: "network_error", answer: "No answer came back.", at: { ...r.at, done: elapsed() } }));
  }
}

/** Run a query typed into the SQL console. */
export async function runSql(sql: string): Promise<void> {
  const text = sql.trim();
  if (!text || isRunning()) return;
  const { id, elapsed } = start("sql", text, { sql: text, intent: "DATA" });
  try {
    const result = await runQuery(text);
    if ("error" in result) {
      const error: ChatError = result.error === "blocked" ? "blocked" : result.error === "timeout" ? "timeout" : "query_error";
      patch(id, (r) => ({ status: "done", error, answer: result.message, at: { ...r.at, done: elapsed() } }));
    } else {
      patch(id, (r) => ({ status: "done", rows: result.rows, truncated: result.truncated, queryMs: result.ms, at: { ...r.at, rows: elapsed(), done: elapsed() } }));
    }
  } catch {
    patch(id, (r) => ({ status: "done", error: "network_error", answer: "The query could not be sent.", at: { ...r.at, done: elapsed() } }));
  }
}

export function clearRuns() {
  runs.set([]);
}

/** Open the SQL console with a query already in the box. */
export function editInConsole(sql: string) {
  mode.set("sql");
  draftSql.set(sql);
}
