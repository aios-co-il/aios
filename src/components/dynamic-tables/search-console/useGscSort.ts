import { useState } from "react";
import type { GscSortColumn } from "./gscQueries";

/**
 * The query table's sort: by position ascending at first (best rank = lowest
 * number = first). Choosing the current column flips the order; a new one
 * starts best-first.
 */
export function useGscSort() {
  const [sortBy, setSortBy] = useState<GscSortColumn>("position");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  /** Flips the order on the current column; a new one starts best-first. */
  function handleSortColumn(column: GscSortColumn) {
    if (sortBy === column) {
      setSortOrder((o) => (o === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(column);
      setSortOrder(column === "position" ? "asc" : "desc");
    }
  }

  return { sortBy, sortOrder, handleSortColumn };
}
