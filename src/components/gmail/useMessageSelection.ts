import { useState } from "react";

/** The messages checked for a bulk action. */
export function useMessageSelection() {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  /** Checks or unchecks one message. */
  function toggle(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  /** Checks every listed message, or none when all are already checked. */
  function toggleAll(ids: Array<string>) {
    if (selectedIds.size === ids.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(ids));
    }
  }

  return {
    selectedIds,
    toggle,
    toggleAll,
    clear: () => setSelectedIds(new Set()),
  };
}
