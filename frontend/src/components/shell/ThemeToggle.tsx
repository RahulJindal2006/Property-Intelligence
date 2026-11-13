"use client";

import { useEffect, useSyncExternalStore } from "react";
import { isDark, loadTheme, setTheme, theme } from "@/lib/ui";
import Icon from "@/components/ui/Icon";

/** Tell React whenever the effective theme may have changed: the system setting, a choice here, or a host page. */
function watchTheme(changed: () => void) {
  const system = window.matchMedia("(prefers-color-scheme: dark)");
  system.addEventListener("change", changed);
  const stop = theme.subscribe(changed);
  const watcher = new MutationObserver(changed);
  watcher.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => {
    system.removeEventListener("change", changed);
    stop();
    watcher.disconnect();
  };
}

/** Switches between light and dark. Until someone chooses, the page follows the system. */
export default function ThemeToggle() {
  const dark = useSyncExternalStore(watchTheme, isDark, () => false);
  useEffect(loadTheme, []);
  return (
    <button type="button" className="btn btn-ghost btn-icon" onClick={() => setTheme(dark ? "light" : "dark")} aria-label={dark ? "Switch to light theme" : "Switch to dark theme"} title={dark ? "Light theme" : "Dark theme"}>
      <Icon name={dark ? "sun" : "moon"} />
    </button>
  );
}
