import type { Property, StatusKey, UnitStatus } from "@/lib/types";

/** How each unit status is drawn, everywhere. */
export const STATUS: Record<StatusKey, { label: string; short: string; fill: string; css: string }> = {
  occupied: { label: "Occupied", short: "Occupied", fill: "var(--occ)", css: "var(--occ)" },
  notice: { label: "Occupied, on notice", short: "On notice", fill: "url(#hatch-occ)", css: "repeating-linear-gradient(135deg, var(--occ) 0 2px, color-mix(in srgb, var(--occ) 28%, transparent) 2px 4.5px)" },
  vacant_rented: { label: "Vacant, leased", short: "Vacant, leased", fill: "url(#hatch-vac)", css: "repeating-linear-gradient(135deg, var(--vac) 0 2px, color-mix(in srgb, var(--vac) 28%, transparent) 2px 4.5px)" },
  vacant_unrented: { label: "Vacant, not leased", short: "Vacant", fill: "var(--vac)", css: "var(--vac)" },
  other: { label: "Model, down or not reported", short: "Other", fill: "var(--other)", css: "var(--other)" },
};
export const STATUS_ORDER: StatusKey[] = ["occupied", "notice", "vacant_rented", "vacant_unrented", "other"];

/** A property's units split by status, in drawing order. */
export function statusCounts(p: Pick<Property, "occupied" | "on_notice" | "vacant_rented" | "vacant_unrented" | "other">): Record<StatusKey, number> {
  return { occupied: p.occupied - p.on_notice, notice: p.on_notice, vacant_rented: p.vacant_rented, vacant_unrented: p.vacant_unrented, other: p.other };
}

export const countsFrom = (status: UnitStatus[]): Record<StatusKey, number> =>
  Object.fromEntries(STATUS_ORDER.map((k) => [k, status.find((s) => s.key === k)?.units ?? 0])) as Record<StatusKey, number>;
