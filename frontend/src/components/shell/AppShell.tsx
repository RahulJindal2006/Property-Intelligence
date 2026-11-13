"use client";

import { usePathname } from "next/navigation";
import { useStore } from "@/lib/store";
import { rail } from "@/lib/ui";
import ChartDefs from "@/components/charts/ChartDefs";
import CommandPalette from "./CommandPalette";
import PropertyPanel from "./PropertyPanel";
import Sidebar from "./Sidebar";
import Toaster from "./Toaster";
import Topbar from "./Topbar";
import Waking from "./Waking";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const narrow = useStore(rail);
  return (
    <div className="app" data-rail={narrow}>
      <Sidebar />
      <div className="main">
        <Topbar />
        {/* keyed by address, so each page arrives with the same short entrance */}
        <main key={pathname} className={`content page-in${pathname === "/chat" ? " flush" : ""}`}>
          {children}
        </main>
      </div>
      <CommandPalette />
      <PropertyPanel />
      <Toaster />
      <Waking />
      <ChartDefs />
    </div>
  );
}
