"use client";

import { usePathname } from "next/navigation";
import { useClientValue } from "@/hooks/useClient";
import { useStore } from "@/lib/store";
import { menu, palette, rail } from "@/lib/ui";
import Icon from "@/components/ui/Icon";
import { MORE, PAGES } from "./Sidebar";
import Mark from "./Mark";
import ThemeToggle from "./ThemeToggle";

export default function Topbar() {
  const pathname = usePathname();
  const narrow = useStore(rail);
  const mac = useClientValue(() => /Mac|iPhone|iPad/.test(navigator.platform), false);
  const page = [...PAGES, ...MORE].find((p) => p.href === pathname);

  return (
    <header className="top">
      <button type="button" className="btn btn-ghost btn-icon only-phone" aria-label="Open menu" aria-controls="sidebar" onClick={() => menu.set(true)}>
        <Icon name="menu" size={18} />
      </button>
      <button type="button" className="btn btn-ghost btn-icon hide-phone" aria-label={narrow ? "Widen the sidebar" : "Narrow the sidebar"} aria-pressed={narrow} title="Sidebar" onClick={() => rail.set(!narrow)} style={{ marginLeft: -8 }}>
        <Icon name="panel-left" />
      </button>
      <span className="only-phone" style={{ color: "var(--fg)" }}>
        <Mark size={20} />
      </span>
      <span className="top-title">{page?.label ?? "Property Intelligence"}</span>
      <button type="button" className="top-search" onClick={() => palette.set(true)} aria-label="Search">
        <Icon name="search" />
        <span>Search properties, questions, columns</span>
        <kbd className="kbd">{mac ? "⌘K" : "Ctrl K"}</kbd>
      </button>
      <ThemeToggle />
    </header>
  );
}
