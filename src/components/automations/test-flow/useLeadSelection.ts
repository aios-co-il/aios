import { useState } from "react";

/** The picked lead ids, with single toggle and select/clear all shown. */
export function useLeadSelection() {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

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

  function toggleAll(shownIds: Array<string>) {
    if (selectedIds.size === shownIds.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(shownIds));
    }
  }

  return {
    selectedIds,
    toggle,
    toggleAll,
    clear: () => setSelectedIds(new Set()),
  };
}
