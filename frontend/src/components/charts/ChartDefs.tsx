import Tip from "./tip";

/**
 * Shared by every chart: the tooltip, and the hatched fills.
 * Hatching always means "about to change": an occupied unit on notice, a vacant unit already leased.
 * It separates those from their solid neighbours by texture, so the charts do not lean on colour alone.
 */
export default function ChartDefs() {
  const hatch = (id: string, color: string) => (
    <pattern id={id} width="4.5" height="4.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="4.5" height="4.5" fill={color} opacity="0.28" />
      <rect width="2" height="4.5" fill={color} />
    </pattern>
  );
  return (
    <>
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <defs>
          {hatch("hatch-occ", "var(--occ)")}
          {hatch("hatch-vac", "var(--vac)")}
        </defs>
      </svg>
      <Tip />
    </>
  );
}
