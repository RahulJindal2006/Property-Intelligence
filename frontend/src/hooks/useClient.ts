import { useEffect, useState, useSyncExternalStore } from "react";

const never = () => () => {};

/** A value only the browser knows (the platform, a media query), with a fallback for the server render. */
export function useClientValue<T>(read: () => T, fallback: T): T {
  return useSyncExternalStore(never, read, () => fallback);
}

/** Load something once and say how it went. `undefined` while loading, `null` if it failed. */
export function useLoad<T>(load: () => Promise<T>, key: string = ""): T | null | undefined {
  const [state, setState] = useState<{ key: string; value: T | null } | undefined>();
  useEffect(() => {
    let current = true;
    load()
      .then((value) => current && setState({ key, value }))
      .catch(() => current && setState({ key, value: null }));
    return () => {
      current = false;
    };
    // `load` is expected to be stable for a given key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state && state.key === key ? state.value : undefined;
}

/** Call `handler` for a key, unless the person is typing in a field. */
export function useKey(key: string, handler: (event: KeyboardEvent) => void, options: { meta?: boolean; whileTyping?: boolean } = {}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== key.toLowerCase()) return;
      if (options.meta !== undefined && options.meta !== (event.metaKey || event.ctrlKey)) return;
      const target = event.target as HTMLElement | null;
      const typing = !!target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if (typing && !options.whileTyping) return;
      handler(event);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
}
