"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * A small panel that opens beside its trigger and closes on Escape or a click elsewhere.
 * It is drawn at the top of the page, not inside its trigger, so no container can clip it,
 * and it stays within the window: under the trigger when there is room, above it when there is not.
 */
export default function Popover({
  trigger,
  children,
  width = 320,
  align = "start",
}: {
  trigger: (props: { onClick: () => void; "aria-expanded": boolean }) => React.ReactNode;
  children: (close: () => void) => React.ReactNode;
  width?: number;
  align?: "start" | "end";
}) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLSpanElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const from = anchor.current?.getBoundingClientRect();
      const el = panel.current;
      if (!from || !el) return;
      const edge = 8;
      const left = Math.min(Math.max(edge, align === "end" ? from.right - el.offsetWidth : from.left), window.innerWidth - el.offsetWidth - edge);
      const below = from.bottom + 6;
      const above = from.top - 6 - el.offsetHeight;
      el.style.left = `${Math.max(edge, left)}px`;
      el.style.top = `${below + el.offsetHeight > window.innerHeight - edge && above > edge ? above : below}px`;
    };
    place();
    window.addEventListener("scroll", place, true); // capture: a scroll inside any container moves the trigger too
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open, align]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!anchor.current?.contains(target) && !panel.current?.contains(target)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <span ref={anchor} style={{ display: "inline-flex" }}>
      {trigger({ onClick: () => setOpen((v) => !v), "aria-expanded": open })}
      {open
        ? createPortal(
            <div className="pop" ref={panel} style={{ width: `min(${width}px, calc(100vw - 16px))` }}>
              {children(() => setOpen(false))}
            </div>,
            document.body
          )
        : null}
    </span>
  );
}
