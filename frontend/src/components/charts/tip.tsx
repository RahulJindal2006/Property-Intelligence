"use client";

import { useLayoutEffect, useRef } from "react";
import { createStore, useStore } from "@/lib/store";

interface TipState {
  x: number;
  y: number;
  content: React.ReactNode;
}
const tipStore = createStore<TipState | null>(null);

/** Show the tooltip at the pointer, or beside an element when it was reached by keyboard. */
export function showTip(at: { clientX: number; clientY: number } | Element, content: React.ReactNode) {
  if (at instanceof Element) {
    const box = at.getBoundingClientRect();
    tipStore.set({ x: box.left + box.width / 2, y: box.top, content });
  } else {
    tipStore.set({ x: at.clientX, y: at.clientY, content });
  }
}
export const hideTip = () => tipStore.set(null);

/** Props that make any mark show a tooltip on hover and on keyboard focus. */
export function tipProps(content: () => React.ReactNode) {
  return {
    onPointerMove: (e: React.PointerEvent) => showTip(e, content()),
    onPointerLeave: hideTip,
    onFocus: (e: React.FocusEvent) => showTip(e.currentTarget, content()),
    onBlur: hideTip,
  };
}

/** One row of a tooltip: a label on the left, a value on the right. */
export function TipRow({ label, value, swatch }: { label: string; value: React.ReactNode; swatch?: string }) {
  return (
    <div className="tip-row">
      <span>
        {swatch ? <i className="dot" style={{ background: swatch }} /> : null}
        {label}
      </span>
      <span>{value}</span>
    </div>
  );
}

/** The single tooltip every chart shares. It stays inside the window. */
export default function Tip() {
  const state = useStore(tipStore);
  const box = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !state) return;
    const { width, height } = el.getBoundingClientRect();
    const left = Math.min(Math.max(state.x + 14, 8), window.innerWidth - width - 8);
    const above = state.y - height - 12;
    el.style.left = `${left}px`;
    el.style.top = `${above < 8 ? state.y + 18 : above}px`;
  }, [state]);

  if (!state) return null;
  return (
    <div className="tip" ref={box} role="tooltip" style={{ left: state.x, top: state.y }}>
      {state.content}
    </div>
  );
}
