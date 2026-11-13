// Every call the interface makes to the FastAPI service. Reads are shared: asking twice costs one request.
import type {
  ChatEvent,
  ConversationExchange,
  DashboardData,
  Example,
  IssuesListResponse,
  PipelineData,
  PropertiesData,
  PropertyDetail,
  QueryResult,
  SchemaData,
} from "./types";
import { waking } from "./ui";

const BASE = "/api";

// ---------- a server that may be asleep ----------
// On free hosting the API sleeps after a quiet spell and takes about a minute to start again. Until it has, its host
// answers with a gateway error, or not at all. Reads wait that out instead of failing, and after a few seconds the
// page says what it is waiting for (components/shell/Waking.tsx). Run locally, none of this is ever noticed.
const PATIENCE = 100_000; // how long a read keeps trying, in ms
const SAY_SO_AFTER = 4_000; // how long before the page mentions the wait
const PAUSE = 2_500; // between tries
const DOZES_AFTER = 10 * 60_000; // a server unheard from for this long may have gone back to sleep
const ASLEEP = new Set([502, 503, 504]);
let slow = 0; // reads that have waited long enough to mention
let lastAnswer = 0; // when the API last answered anything

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** GET a path, trying again while the server looks asleep. Resolves with whatever it answers in the end. */
async function whenAwake(path: string): Promise<Response> {
  const began = Date.now();
  let mentioned = false;
  const mention = setTimeout(() => {
    mentioned = true;
    slow++;
    waking.set(true);
  }, SAY_SO_AFTER);
  try {
    for (;;) {
      const lastTry = Date.now() - began > PATIENCE;
      try {
        const res = await fetch(`${BASE}${path}`);
        // every read here returns JSON, so a page of HTML is the host saying "starting up"
        const asleep = ASLEEP.has(res.status) || (res.ok && !(res.headers.get("content-type") ?? "").includes("json"));
        if (!asleep) lastAnswer = Date.now();
        if (!asleep || lastTry) return res;
      } catch (e) {
        if (lastTry) throw e;
      }
      await pause(PAUSE);
    }
  } finally {
    clearTimeout(mention);
    if (mentioned && --slow === 0) waking.set(false);
  }
}

/** Before sending something that is not simply sent twice, give a server that may have dozed off the chance to start. */
async function awake(): Promise<void> {
  if (Date.now() - lastAnswer < DOZES_AFTER) return;
  await whenAwake("/health").catch(() => undefined); // if it never wakes, the request that follows reports the failure
}

const shared = new Map<string, Promise<unknown>>();
function read<T>(path: string): Promise<T> {
  let request = shared.get(path) as Promise<T> | undefined;
  if (!request) {
    request = whenAwake(path).then((res) => {
      if (!res.ok) throw new Error(`${path} failed`);
      return res.json() as Promise<T>;
    });
    request.catch(() => shared.delete(path)); // a failed read may be tried again
    shared.set(path, request);
  }
  return request;
}

/** Forget every saved read, so whatever loads next asks the API again. */
export const forgetReads = () => shared.clear();

export const getDashboard = () => read<DashboardData>("/dashboard");
export const getPropertiesOverview = () => read<PropertiesData>("/properties/overview");
export const getProperty = (slug: string) => read<PropertyDetail>(`/properties/${encodeURIComponent(slug)}`);
export const getSchema = () => read<SchemaData>("/schema");
export const getExamples = () => read<Example[]>("/examples");
export const getPipeline = () => read<PipelineData>("/pipeline");

/** Run one read-only query in the SQL console. */
export async function runQuery(sql: string): Promise<QueryResult> {
  await awake();
  const res = await fetch(`${BASE}/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sql }),
  });
  if (!res.ok) throw new Error("Query request failed");
  lastAnswer = Date.now();
  return res.json();
}

/**
 * Ask a question and hear about each step as it finishes: the intent, the SQL, the rows, then the answer.
 * Falls back to the single-reply endpoint if the stream cannot be opened.
 */
export async function askQuestion(message: string, history: ConversationExchange[], onEvent: (event: ChatEvent) => void): Promise<void> {
  const body = JSON.stringify({ message, conversation_history: history });
  const headers = { "Content-Type": "application/json" };
  let seen = 0;
  await awake();
  try {
    const res = await fetch(`${BASE}/chat/stream`, { method: "POST", headers, body });
    if (!res.ok || !res.body) throw new Error("no stream");
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let pending = "";
    for (;;) {
      const { value, done } = await reader.read();
      pending += decoder.decode(value ?? new Uint8Array(), { stream: !done });
      const lines = pending.split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        seen++;
        lastAnswer = Date.now();
        onEvent(JSON.parse(line) as ChatEvent);
      }
      if (done) break;
    }
    if (seen) return;
    throw new Error("empty stream");
  } catch (e) {
    if (seen) throw e; // the answer broke off part-way: report it rather than asking twice
  }
  const res = await fetch(`${BASE}/chat`, { method: "POST", headers, body });
  if (!res.ok) throw new Error("Chat request failed");
  const reply = await res.json();
  onEvent({ type: "answer", intent: reply.intent, answer: reply.answer, sql_query: reply.sql_query ?? undefined, data: reply.data ?? undefined, error: reply.error ?? undefined });
}

export async function submitIssue(question: string, whatWentWrong: string, severity: string): Promise<void> {
  await awake();
  const res = await fetch(`${BASE}/issues`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, what_went_wrong: whatWentWrong, severity }),
  });
  if (!res.ok) throw new Error("Issue submission failed");
}

export async function getIssues(password: string): Promise<IssuesListResponse> {
  const res = await fetch(`${BASE}/issues`, { headers: { "x-admin-password": password } });
  if (!res.ok) {
    if (res.status === 401) throw new Error("Invalid password");
    throw new Error("Failed to fetch issues");
  }
  return res.json();
}

export async function resolveIssue(issueId: number, password: string): Promise<void> {
  const res = await fetch(`${BASE}/issues/${issueId}/resolve`, { method: "POST", headers: { "x-admin-password": password } });
  if (!res.ok) throw new Error("Failed to resolve issue");
}
