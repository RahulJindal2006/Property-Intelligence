"use client";

import { useStore } from "@/lib/store";
import { notices } from "@/lib/ui";
import Icon from "@/components/ui/Icon";

export default function Toaster() {
  const list = useStore(notices);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {list.map((n) => (
        <div key={n.id} className="toast">
          <Icon name="check" size={14} />
          {n.text}
        </div>
      ))}
    </div>
  );
}
