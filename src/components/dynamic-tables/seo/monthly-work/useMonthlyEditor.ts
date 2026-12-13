import { useEffect, useState } from "react";
import {
  emptySeoMonthlyWork,
  parseSeoMonthlyWork,
  type SeoMonthlyWork,
} from "@/lib/seoMonthlyWork";
import type { MonthlyWorkRow, SeoMonthStatus } from "./monthlyWorkTypes";

/**
 * Editable status and work of the month. Loads the saved row (backfilling
 * the summary from legacy notes) once fetching ends, and tracks unsaved
 * changes.
 */
export function useMonthlyEditor(
  row: MonthlyWorkRow | null | undefined,
  isFetching: boolean,
  selectedMonth: string,
) {
  const [status, setStatus] = useState<SeoMonthStatus>("stable");
  const [work, setWork] = useState<SeoMonthlyWork>(emptySeoMonthlyWork());
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (isFetching) {
      return;
    }
    if (!row) {
      setStatus("stable");
      setWork(emptySeoMonthlyWork());
      setDirty(false);
      return;
    }
    setStatus(row.status || "stable");
    const parsed = parseSeoMonthlyWork(row.work);
    if (!parsed.summary && row.notes) {
      parsed.summary = row.notes;
    }
    setWork(parsed);
    setDirty(false);
  }, [row, isFetching, selectedMonth]);

  /** Applies an edit to the work and marks it unsaved. */
  function patchWork(updater: (prev: SeoMonthlyWork) => SeoMonthlyWork) {
    setWork((prev) => updater(prev));
    setDirty(true);
  }
  /** Changes the month's trend and marks it unsaved. */
  function changeStatus(next: SeoMonthStatus) {
    setStatus(next);
    setDirty(true);
  }
  return { status, work, setWork, dirty, setDirty, patchWork, changeStatus };
}

/** The month's editable state. */
export type MonthlyEditor = ReturnType<typeof useMonthlyEditor>;
