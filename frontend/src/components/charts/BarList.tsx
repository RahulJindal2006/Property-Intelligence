"use client";

import { tipProps } from "./tip";

export interface BarItem {
  label: string;
  value: number;
  /** What the value reads as, already formatted. */
  text: string;
  tip?: React.ReactNode;
}

/**
 * Bars for a ranked list. Amounts below zero run left from a shared zero line and are drawn in red,
 * so a list that mixes charges and credits reads correctly.
 */
export default function BarList({ items, labelWidth = 200, mono, full, onPick }: { items: BarItem[]; labelWidth?: number; mono?: boolean; /** The value a full-width bar stands for, such as 100 for a percentage. */ full?: number; onPick?: (item: BarItem) => void }) {
  const most = Math.max(...items.map((i) => i.value), full ?? 0);
  const least = Math.min(...items.map((i) => i.value), 0);
  const span = most - least || 1;
  const zero = (-least / span) * 100;

  return (
    <div className="barlist" style={{ ["--label" as string]: `${labelWidth}px` }}>
      {items.map((item) => {
        const width = (Math.abs(item.value) / span) * 100;
        const body = (
          <>
            <span className={`name${mono ? " mono" : ""}`} title={item.label}>
              {item.label}
            </span>
            <span className="barlist-track">
              {least < 0 ? <span className="barlist-zero" style={{ left: `${zero}%` }} /> : null}
              <i className={item.value < 0 ? "minus" : undefined} style={item.value < 0 ? { right: `${100 - zero}%`, width: `${width}%` } : { left: `${zero}%`, width: `${width}%` }} />
            </span>
            <span className={`value${item.value < 0 ? " neg" : ""}`}>{item.text}</span>
          </>
        );
        const tip = item.tip ? tipProps(() => item.tip) : {};
        return onPick ? (
          <button key={item.label} type="button" className="barlist-row" onClick={() => onPick(item)} {...tip}>
            {body}
          </button>
        ) : (
          <div key={item.label} className="barlist-row" tabIndex={item.tip ? 0 : undefined} {...tip}>
            {body}
          </div>
        );
      })}
    </div>
  );
}
