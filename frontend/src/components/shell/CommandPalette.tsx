"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { getDashboard, getSchema } from "@/lib/api";
import { pct } from "@/lib/format";
import { score } from "@/lib/fuzzy";
import { LIBRARY, STARTERS } from "@/lib/questions";
import { ask, mode } from "@/lib/runs";
import { useStore } from "@/lib/store";
import { isDark, openProperty, palette, schemaView, setTheme } from "@/lib/ui";
import { useKey, useLoad } from "@/hooks/useClient";
import Icon, { type IconName } from "@/components/ui/Icon";
import { MORE, PAGES } from "./Sidebar";

interface Item {
  id: string;
  group: "Go to" | "Properties" | "Ask" | "Tables and columns" | "Actions";
  label: string;
  hint?: string;
  icon: IconName;
  run: () => void;
}
const GROUPS: Item["group"][] = ["Go to", "Properties", "Ask", "Tables and columns", "Actions"];

function Palette() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const dashboard = useLoad(getDashboard);
  const schema = useLoad(getSchema);

  const items = useMemo<Item[]>(() => {
    const go = (href: string) => () => router.push(href);
    const all: Item[] = [...PAGES, ...MORE].map((p) => ({ id: `page${p.href}`, group: "Go to", label: p.label, icon: p.icon, run: go(p.href) }));
    for (const p of dashboard?.properties ?? []) {
      all.push({ id: `prop-${p.slug}`, group: "Properties", label: p.name, hint: `${p.units} units, ${pct(p.occupancy)} occupied`, icon: "properties", run: () => openProperty(p.slug) });
    }
    const questions = [...new Set([...STARTERS, ...LIBRARY.flatMap((g) => g.questions)])];
    for (const q of questions) {
      all.push({
        id: `ask-${q}`,
        group: "Ask",
        label: q,
        icon: "ask",
        run: () => {
          mode.set("ask");
          ask(q);
          router.push("/chat");
        },
      });
    }
    for (const t of schema?.tables ?? []) {
      const open = (column?: string) => () => {
        schemaView.set({ table: t.name, column });
        router.push("/schema");
      };
      all.push({ id: `table-${t.name}`, group: "Tables and columns", label: t.name, hint: `${t.rows.toLocaleString("en-US")} rows`, icon: "table", run: open() });
      for (const f of t.fields) all.push({ id: `col-${t.name}-${f.name}`, group: "Tables and columns", label: f.name, hint: t.name, icon: "schema", run: open(f.name) });
    }
    all.push({ id: "theme", group: "Actions", label: "Switch between light and dark", icon: "sun", run: () => setTheme(isDark() ? "light" : "dark") });
    all.push({ id: "system", group: "Actions", label: "Follow the system theme", icon: "moon", run: () => setTheme("system") });
    all.push({ id: "sql", group: "Actions", label: "Open the SQL console", icon: "terminal", run: () => { mode.set("sql"); router.push("/chat"); } });
    return all;
  }, [dashboard, schema, router]);

  const shown = useMemo(() => {
    const q = query.trim();
    if (!q) return items.filter((i) => i.group === "Go to" || i.group === "Actions" || (i.group === "Ask" && STARTERS.includes(i.label)));
    const ranked = items.map((item) => ({ item, s: Math.max(score(q, item.label), item.hint ? score(q, item.hint) - 1 : -1) })).filter((r) => r.s >= 0);
    ranked.sort((a, b) => b.s - a.s);
    const perGroup: Record<string, number> = {};
    return ranked.filter((r) => (perGroup[r.item.group] = (perGroup[r.item.group] ?? 0) + 1) <= 6).map((r) => r.item);
  }, [items, query]);

  // keep the grouped order on screen and in the keyboard the same
  const ordered = useMemo(() => GROUPS.flatMap((g) => shown.filter((i) => i.group === g)), [shown]);
  const current = Math.min(active, Math.max(ordered.length - 1, 0));

  const choose = (item: Item | undefined) => {
    if (!item) return;
    palette.set(false);
    item.run();
  };

  useEffect(() => {
    list.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: "nearest" });
  }, [current]);

  return (
    <>
      <div className="veil" onClick={() => palette.set(false)} />
      <div className="dialog palette" role="dialog" aria-modal="true" aria-label="Search">
        <div className="palette-input">
          <Icon name="search" />
          <input
            autoFocus
            value={query}
            placeholder="Search properties, questions, tables and columns"
            aria-label="Search"
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive(Math.min(current + 1, ordered.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive(Math.max(current - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                choose(ordered[current]);
              } else if (e.key === "Escape") {
                palette.set(false);
              }
            }}
          />
          <kbd className="kbd">Esc</kbd>
        </div>
        <div className="palette-list" ref={list}>
          {ordered.length === 0 ? <div className="empty">Nothing matches &ldquo;{query}&rdquo;. Try a property name, a column, or a question.</div> : null}
          {GROUPS.map((group) => {
            const members = ordered.filter((i) => i.group === group);
            if (!members.length) return null;
            return (
              <div key={group}>
                <div className="palette-group">{group}</div>
                {members.map((item) => {
                  const index = ordered.indexOf(item);
                  return (
                    <button key={item.id} type="button" className="palette-item" data-active={index === current} onMouseMove={() => setActive(index)} onClick={() => choose(item)}>
                      <Icon name={item.icon} />
                      <span className={item.group === "Tables and columns" ? "mono" : undefined}>{item.label}</span>
                      {item.hint ? <small className={item.group === "Tables and columns" && item.icon === "schema" ? "mono" : undefined}>{item.hint}</small> : null}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
        <div className="palette-foot">
          <span>
            <kbd className="kbd">↑</kbd>
            <kbd className="kbd">↓</kbd> to move
          </span>
          <span>
            <kbd className="kbd">↵</kbd> to open
          </span>
        </div>
      </div>
    </>
  );
}

/** Search for anything from anywhere: Ctrl or Command with K, or the slash key. */
export default function CommandPalette() {
  const open = useStore(palette);
  useKey("k", (e) => { e.preventDefault(); palette.set(!palette.get()); }, { meta: true, whileTyping: true });
  useKey("/", (e) => { e.preventDefault(); palette.set(true); });
  return open ? <Palette /> : null;
}
