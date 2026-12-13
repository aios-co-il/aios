import { useEffect, useState } from "react";
import type { GaCustomRange } from "./GaDateFilters";
import { mapExternalGaPreset, type GaDatePreset } from "./gaDatePreset";
import { resolveGaRange } from "./gaRange";
import { previousGaRange } from "./gaRecord";

/**
 * The Analytics report's period: the preset (following the parent's filter
 * when it has one), its own custom range, the comparison switch, the
 * calendar's open state, and the current and previous date ranges.
 */
export function useGaPeriod(
  externalDateFilter: string | undefined,
  externalCustomDateRange:
    { from: Date | undefined; to: Date | undefined } | undefined,
) {
  const usesExternalFilter = typeof externalDateFilter === "string";
  const [datePreset, setDatePreset] = useState<GaDatePreset>(
    mapExternalGaPreset(externalDateFilter),
  );
  const [customDateRange, setCustomDateRange] = useState<GaCustomRange>({
    from: undefined,
    to: undefined,
  });
  // Sync with external date filter when it changes
  useEffect(() => {
    if (externalDateFilter) {
      setDatePreset(mapExternalGaPreset(externalDateFilter));
    }
  }, [externalDateFilter]);
  const [showComparison, setShowComparison] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);

  const currentRange = resolveGaRange(datePreset, {
    usesExternalFilter,
    external: externalCustomDateRange,
    own: customDateRange,
  });
  const previousRange = previousGaRange(currentRange);
  return {
    usesExternalFilter,
    datePreset,
    setDatePreset,
    customDateRange,
    setCustomDateRange,
    showComparison,
    setShowComparison,
    calendarOpen,
    setCalendarOpen,
    currentRange,
    previousRange,
  };
}
