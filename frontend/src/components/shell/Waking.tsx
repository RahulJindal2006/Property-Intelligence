"use client";

import { useStore } from "@/lib/store";
import { waking } from "@/lib/ui";

/** Says what the page is waiting for when a hosted API had gone to sleep. It goes away when the data arrives. */
export default function Waking() {
  const on = useStore(waking);
  if (!on) return null;
  return (
    <div className="waking" role="status">
      <i aria-hidden="true" />
      <span>
        <b>Waking the server.</b> It sleeps between visits and takes up to a minute to start.
      </span>
    </div>
  );
}
