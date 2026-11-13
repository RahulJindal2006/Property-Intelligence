// What is open right now: the command palette, the property panel, the phone menu, and any brief notices.
import { createStore } from "./store";

export const palette = createStore(false);
export const propertyPanel = createStore<string | null>(null); // a property's slug
export const menu = createStore(false);
/** The property the dashboard is focused on, if any. Shared so the property panel can set it. */
export const dashboardFocus = createStore<string | null>(null);
export const rail = createStore(false); // the sidebar narrowed to icons
/** True while a page has been waiting on the API for a few seconds. A hosted copy's server sleeps between visits. */
export const waking = createStore(false);
/** What the schema page is showing. The search palette sets it to open a table, or one of its columns. */
export const schemaView = createStore<{ table: string; column?: string; tab?: "columns" | "rows" | "query" } | null>(null);

export interface Notice {
  id: number;
  text: string;
}
export const notices = createStore<Notice[]>([]);
let nextNotice = 1;

/** Show a short confirmation ("Copied", "Report saved") for a few seconds. */
export function notify(text: string) {
  const id = nextNotice++;
  notices.set((list) => [...list, { id, text }]);
  setTimeout(() => notices.set((list) => list.filter((n) => n.id !== id)), 2600);
}

export const openProperty = (slug: string) => {
  palette.set(false);
  propertyPanel.set(slug);
};

// ---------- theme ----------
export type Theme = "system" | "light" | "dark";
const THEME_KEY = "pi-theme";

function stored(): Theme {
  try {
    const value = window.localStorage.getItem(THEME_KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

export const theme = createStore<Theme>("system");

/** Read the saved choice once the page is in the browser. */
export function loadTheme() {
  theme.set(stored());
}

export function setTheme(next: Theme) {
  theme.set(next);
  const root = document.documentElement;
  if (next === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", next);
  try {
    if (next === "system") window.localStorage.removeItem(THEME_KEY);
    else window.localStorage.setItem(THEME_KEY, next);
  } catch {
    /* the choice still applies for this visit */
  }
}

/** Whether the page is showing dark right now, whichever way that was decided. */
export function isDark(): boolean {
  const explicit = document.documentElement.getAttribute("data-theme");
  if (explicit === "dark") return true;
  if (explicit === "light") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}
