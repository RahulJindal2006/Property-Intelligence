import type { StatusKey } from "@/lib/types";
import { STATUS, STATUS_ORDER } from "./status";

const CELL = 10;
const GAP = 2.4;
const R = 1.8;

/** The outline of one rounded square, as path commands. */
const square = (x: number, y: number) =>
  `M${x + R} ${y}h${CELL - 2 * R}a${R} ${R} 0 0 1 ${R} ${R}v${CELL - 2 * R}a${R} ${R} 0 0 1 -${R} ${R}h-${CELL - 2 * R}a${R} ${R} 0 0 1 -${R} -${R}v-${CELL - 2 * R}a${R} ${R} 0 0 1 ${R} -${R}z`;

/**
 * A building drawn as its units: one square each, filled from the ground up in status order,
 * so vacancy sits on the top floors. Each status is a single path, however many units it has.
 */
export default function UnitGrid({
  counts,
  across,
  focus,
  label,
}: {
  counts: Record<StatusKey, number>;
  across: number;
  /** Dim every status but this one. */
  focus?: StatusKey | null;
  label: string;
}) {
  const total = STATUS_ORDER.reduce((n, k) => n + counts[k], 0);
  const floors = Math.max(1, Math.ceil(total / across));
  const pitch = CELL + GAP;
  const width = across * pitch - GAP;
  const height = floors * pitch - GAP;

  const paths: Record<string, string> = {};
  let index = 0;
  for (const key of STATUS_ORDER) {
    let d = "";
    for (let n = 0; n < counts[key]; n++, index++) {
      d += square((index % across) * pitch, height - CELL - Math.floor(index / across) * pitch);
    }
    paths[key] = d;
  }

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label={label} style={{ display: "block" }}>
      {STATUS_ORDER.map((key) =>
        paths[key] ? <path key={key} d={paths[key]} fill={STATUS[key].fill} opacity={focus && focus !== key ? 0.12 : 1} style={{ transition: "opacity 160ms" }} /> : null
      )}
    </svg>
  );
}

/** How many units wide a building is drawn: wider for bigger properties, so heights stay comparable. */
export function widthFor(units: number): number {
  return Math.min(22, Math.max(9, Math.round(Math.sqrt(units / 2.2))));
}
