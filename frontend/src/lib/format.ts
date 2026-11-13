export const int = (n: number) => Math.round(n).toLocaleString("en-US");
export const pct = (n: number, digits = 1) => `${n.toFixed(digits)}%`;

/** Whole dollars. Credits are shown the way a ledger shows them: in parentheses. */
export function money(n: number, digits = 0): string {
  const s = Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return n < 0 ? `($${s})` : `$${s}`;
}

/** "$7.56M" for headline figures. */
export function moneyShort(n: number): string {
  const a = Math.abs(n);
  const s = a >= 1e6 ? `$${(a / 1e6).toFixed(2)}M` : a >= 1e3 ? `$${(a / 1e3).toFixed(0)}K` : `$${a.toFixed(0)}`;
  return n < 0 ? `(${s})` : s;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2026-02-25" to "25 Feb 2026", without letting the browser shift the day across time zones. */
export function longDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return y && m && d ? `${d} ${MONTHS[m - 1]} ${y}` : iso;
}

/** Turns a database column name into a readable heading: Occupancy_Pct to "Occupancy pct". */
export function heading(key: string): string {
  const s = key.replace(/_/g, " ").trim();
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase().replace(/\bid\b/g, "ID").replace(/\bpct\b/g, "%").replace(/\bsq ft\b/g, "sq ft");
}

export function cell(v: unknown, key = ""): string {
  if (v === null || v === undefined || v === "") return "";
  if (typeof v === "number") {
    // shown as the query returned it: rounding an already rounded 80.25 again would give 80.3
    if (/pct|occupancy|percent/i.test(key)) return `${v.toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;
    if (/rent|amount|balance|deposit|revenue|charge/i.test(key) && !/code/i.test(key)) return money(v, Number.isInteger(v) ? 0 : 2);
    return Number.isInteger(v) ? int(v) : v.toLocaleString("en-US", { maximumFractionDigits: 2 });
  }
  return String(v);
}

/** "2026-02-25" to "25 Feb". */
export function shortDate(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return m && d ? `${d} ${MONTHS[m - 1]}` : iso;
}

/** Whole days from one date to another, both YYYY-MM-DD, counted in UTC so daylight saving cannot shift them. */
export function daysBetween(from: string, to: string): number {
  const utc = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(to) - utc(from)) / 86_400_000);
}

export const plural = (n: number, one: string, many = `${one}s`) => `${int(n)} ${n === 1 ? one : many}`;

/** "1.9 s" or "340 ms". */
export const duration = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.max(1, Math.round(ms))} ms`);

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
/** A model's id as its name: "claude-haiku-5-5" is "Claude Haiku 5.5", "gpt-3.5-turbo" is "GPT-3.5 Turbo". Anything else is shown as it is. */
export function modelName(id: string): string {
  const claude = id.match(/^claude-([a-z]+)-(\d+)(?:-(\d))?$/);
  if (claude) return `Claude ${capital(claude[1])} ${claude[2]}${claude[3] ? `.${claude[3]}` : ""}`;
  const gpt = id.match(/^gpt-([\d.]+[a-z]?)(?:-([a-z-]+))?$/);
  if (gpt) return `GPT-${gpt[1]}${gpt[2] ? ` ${gpt[2].split("-").map(capital).join(" ")}` : ""}`;
  return id;
}
