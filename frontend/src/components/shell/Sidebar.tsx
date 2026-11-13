"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { getDashboard } from "@/lib/api";
import { useLoad } from "@/hooks/useClient";
import { longDate } from "@/lib/format";
import { useStore } from "@/lib/store";
import { menu } from "@/lib/ui";
import Icon, { type IconName } from "@/components/ui/Icon";
import Mark from "./Mark";

export const PAGES: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Overview", icon: "overview" },
  { href: "/chat", label: "Ask", icon: "ask" },
  { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/properties", label: "Properties", icon: "properties" },
  { href: "/schema", label: "Schema", icon: "schema" },
  { href: "/how-it-works", label: "How it works", icon: "pipeline" },
];
export const MORE: typeof PAGES = [
  { href: "/about", label: "About", icon: "about" },
  { href: "/issues", label: "Issue reports", icon: "flag" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const open = useStore(menu);
  const data = useLoad(getDashboard); // undefined while it loads, null if it could not

  const link = (p: (typeof PAGES)[number]) => (
    <Link key={p.href} href={p.href} className="nav-link" aria-current={pathname === p.href ? "page" : undefined} title={p.label} onClick={() => menu.set(false)}>
      <Icon name={p.icon} />
      <span>{p.label}</span>
    </Link>
  );

  return (
    <>
      {open ? <div className="menu-veil" onClick={() => menu.set(false)} /> : null}
      <aside className="side" id="sidebar" data-open={open}>
        <Link href="/" className="brand" onClick={() => menu.set(false)}>
          <Mark />
          <span>Property Intelligence</span>
        </Link>
        <nav className="nav" aria-label="Pages">
          {PAGES.map(link)}
          <div className="nav-rule" />
          {MORE.map(link)}
        </nav>
        <div className="side-foot">
          <div>
            Data snapshot
            <b>{data ? longDate(data.as_of) : data === undefined ? "Connecting" : "Not connected"}</b>
          </div>
          <div className="row" style={{ gap: 14 }}>
            <a href="https://github.com/RahulJindal2006/Property-Intelligence" target="_blank" rel="noopener noreferrer">
              Source code
            </a>
            <a href="https://www.linkedin.com/in/rahuljindal-cs/" target="_blank" rel="noopener noreferrer">
              Rahul Jindal
            </a>
          </div>
        </div>
      </aside>
    </>
  );
}
