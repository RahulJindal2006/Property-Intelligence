// Reading SQL for display: line breaks, colouring, and which tables a query touches.

export const TABLES = ["lease_charges", "property_summary", "summary_groups", "charge_code_summary"] as const;

const CLAUSE = /^(FROM|WHERE|GROUP BY|HAVING|ORDER BY|LIMIT|UNION ALL|UNION)\b/i;

/** Split at the top level only: brackets and quoted text are left alone. */
function splitTopLevel(text: string, at: (rest: string, ch: string, i: number) => boolean, glue: string): string {
  let out = "";
  let depth = 0;
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "'") quoted = !quoted;
    if (!quoted) {
      if (ch === "(") depth++;
      if (ch === ")") depth = Math.max(0, depth - 1);
      if (depth === 0 && at(text.slice(i + 1), ch, i)) {
        out += ch === " " ? glue : ch + glue;
        if (ch !== " ") i++; // skip the space after a comma
        continue;
      }
    }
    out += ch;
  }
  return out;
}

/** A model writes a query on one line. Put each clause on its own line so it can be read. */
export function layoutSql(sql: string): string {
  const text = sql.trim();
  if (text.includes("\n")) return text;
  const clauses = splitTopLevel(text, (rest, ch) => ch === " " && CLAUSE.test(rest), "\n");
  const [first, ...rest] = clauses.split("\n");
  if (first.length <= 84 || !/^SELECT\b/i.test(first)) return clauses;
  const list = splitTopLevel(first, (after, ch) => ch === "," && after.startsWith(" "), "\n       ");
  return [list, ...rest].join("\n");
}

const KEYWORDS =
  /\b(SELECT|FROM|WHERE|GROUP BY|ORDER BY|HAVING|LIMIT|AS|AND|OR|NOT|IN|IS|NULL|LIKE|BETWEEN|JOIN|LEFT|INNER|ON|DISTINCT|CASE|WHEN|THEN|ELSE|END|ASC|DESC|UNION|ALL|WITH)\b/gi;
const FUNCTIONS = /\b(SUM|COUNT|AVG|MIN|MAX|ROUND|DATE|CAST|COALESCE|SUBSTR|INSTR|STRFTIME|GROUP_CONCAT|REPLACE|LOWER|UPPER)(?=\()/gi;

/** HTML for a query: escaped first, then strings, numbers, functions and keywords marked. */
export function highlightSql(sql: string): string {
  const escaped = sql.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return escaped
    .split(/('(?:[^']|'')*')/g)
    .map((part, i) =>
      i % 2 === 1
        ? `<span class="s">${part}</span>`
        : part
            .replace(/\b\d+(\.\d+)?\b/g, '<span class="n">$&</span>')
            .replace(FUNCTIONS, '<span class="f">$&</span>')
            .replace(KEYWORDS, '<span class="k">$&</span>')
    )
    .join("");
}

/** The tables a query reads, in the order the schema lists them. */
export function tablesRead(sql: string): string[] {
  const text = sql.replace(/'(?:[^']|'')*'/g, "''").toLowerCase();
  return TABLES.filter((t) => new RegExp(`\\b${t}\\b`).test(text));
}
