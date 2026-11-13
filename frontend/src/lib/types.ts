// The shapes the API returns. backend/app/services/portfolio.py is where the figures are computed.

export interface Property {
  slug: string;
  name: string;
  ledgers: string[];
  units: number;
  occupied: number;
  on_notice: number;
  vacant_rented: number;
  vacant_unrented: number;
  vacant: number;
  other: number;
  available: number;
  occupancy: number;
  leased: number;
  trend: number;
  avg_rent: number | null;
  applicants: number;
  security_deposit: number;
  other_deposits: number;
  /** False when the property's rent roll lists totals only: no resident rows, so no charges, lease dates or balances. */
  detail: boolean;
  residents: number | null;
  net_charges: number | null;
  balance_owed: number | null;
  expiring: number | null;
}

export interface Kpis {
  properties: number;
  ledgers: number;
  units: number;
  occupied: number;
  occupancy: number;
  vacant: number;
  on_notice: number;
  applicants: number;
  security_deposits: number;
  avg_rent: number | null;
}

export type StatusKey = "occupied" | "notice" | "vacant_rented" | "vacant_unrented" | "other";
export interface UnitStatus {
  key: StatusKey;
  label: string;
  units: number;
}

export interface ChargeLine {
  charge_code: string;
  amount: number;
  ledgers: number;
}
export interface Revenue {
  gross: number;
  credits: number;
  net: number;
  lines: ChargeLine[];
}

/** One lease end date: resident name, unit, ledger id, date (YYYY-MM-DD). */
export type Lease = [name: string, unit: string, ledger: string, date: string];
export interface Expirations {
  window_days: number;
  count: number;
  by_month: { month: string; label: string; leases: number }[];
  leases: Lease[];
}

export interface Balance {
  name: string;
  unit: string;
  ledger: string;
  balance: number;
}
export interface Balances {
  count: number;
  total: number;
  residents: Balance[];
}

/** The SQL behind each headline figure, keyed by figure. */
export type Sources = Record<
  "units" | "occupancy" | "vacant" | "on_notice" | "avg_rent" | "applicants" | "security_deposits" | "net_charges" | "expiring" | "balances",
  string
>;

export interface Panels {
  revenue: Revenue;
  expirations: Expirations;
  balances: Balances;
  sources: Sources;
}

export interface Coverage {
  properties: number;
  properties_with_detail: number;
  units: number;
  units_with_detail: number;
  without_detail: string[];
}

export interface DataCheck {
  label: string;
  value: number;
  detail: string;
}

export interface DashboardData extends Panels {
  as_of: string;
  kpis: Kpis;
  status: UnitStatus[];
  properties: Property[];
  coverage: Coverage;
  checks: DataCheck[];
}

export interface LedgerRow {
  id: string;
  units: number;
  occupied: number;
  vacant: number;
  occupancy: number;
  avg_rent: number | null;
}

export interface PropertyDetail extends Panels {
  as_of: string;
  property: Property;
  kpis: Kpis;
  status: UnitStatus[];
  ledgers: LedgerRow[];
  rent: { low: number; high: number } | null;
}

export interface Ledger {
  id: string;
  property: string;
  units: number;
  occupied: number;
  occupancy: number;
  avg_rent: number | null;
}

export interface PropertiesData {
  as_of: string;
  kpis: Kpis;
  status: UnitStatus[];
  properties: Property[];
  ledgers: Ledger[];
}

export type Row = Record<string, unknown>;

export interface Example {
  label: string;
  question: string;
  sql: string;
  rows: Row[];
  ms: number;
}

export interface SchemaField {
  name: string;
  type: string;
  note: string;
}
export interface SchemaTable {
  name: string;
  /** What one row stands for, in a few words. */
  grain: string;
  description: string;
  example_query: string;
  rows: number;
  fields: SchemaField[];
  preview: Row[];
}
export interface SchemaData {
  stats: { tables: number; total_columns: number; total_rows: number; properties: number; ledgers: number; engine: string };
  tables: SchemaTable[];
  relations: { from: string; to: string; on: string; kind: string }[];
}

export interface RawRow {
  row: number;
  kind: "title" | "header" | "section" | "resident" | "charge" | "total" | "blank";
  cells: string[];
  becomes: number | null;
}
export interface PipelineSample {
  key: string;
  label: string;
  table: string;
  raw: RawRow[];
  clean: Row[];
}
export interface PipelineData {
  reports: { rent_roll: number; availability: number };
  tables: { name: string; rows: number; columns: number; source: "rent_roll" | "availability" }[];
  sample: { report: string; sheet_rows: number; samples: PipelineSample[] } | null;
  /** Worked examples in the SQL prompt. Each one is run by the tests. */
  prompt_examples: number;
  model: string;
  limits: { seconds: number; rows: number; summary_rows: number };
  /** The automated checks, named after their test functions. */
  checks: string[];
}

// ---------- asking ----------
export interface ConversationExchange {
  question: string;
  answer: string;
}

export type ChatError = "blocked" | "query_error" | "not_configured" | "model_error" | "network_error" | "timeout" | "rate_limited" | "too_long";

/** One step of an answer, as /api/chat/stream sends it. The last event is always "answer". */
export type ChatEvent =
  | { type: "intent"; intent: "DATA" | "CHAT" }
  | { type: "sql"; sql: string }
  | { type: "rows"; data: Row[]; row_count: number; truncated: boolean; ms: number }
  | { type: "answer"; intent: "DATA" | "CHAT"; answer: string; sql_query?: string; data?: Row[]; error?: ChatError };

export type QueryResult =
  | { columns: string[]; rows: Row[]; row_count: number; truncated: boolean; ms: number }
  | { error: "blocked" | "query_error" | "timeout" | "database"; message: string };

export interface IssueResponse {
  id: number;
  timestamp: string;
  question: string;
  what_went_wrong: string;
  severity: string;
  resolved_at?: string | null;
}

export interface IssuesListResponse {
  open_issues: IssueResponse[];
  resolved_issues: IssueResponse[];
  total: number;
  open_count: number;
  high_count: number;
  medium_count: number;
  low_count: number;
}
