import { useState } from "react";
import { GaDateFilters, type GaCustomRange } from "./GaDateFilters";
import type { GaFiltersCase } from "./gaDateFiltersCases.test-fixture";
import type { GaDatePreset } from "./gaDatePreset";

/** Renders the filters with state the way the dashboard keeps it. */
export function GaDateFiltersHarness({
  c,
  log,
}: {
  c: GaFiltersCase;
  log: (name: string, value: unknown) => void;
}) {
  const [preset, setPreset] = useState<GaDatePreset>(c.preset);
  const [range, setRange] = useState<GaCustomRange>({ from: c.from, to: c.to });
  const [comparison, setComparison] = useState(c.comparison);
  const [open, setOpen] = useState(c.calendarOpen);
  return (
    <GaDateFilters
      usesExternalFilter={c.external}
      datePreset={preset}
      onDatePresetChange={(p) => {
        log("preset", p);
        setPreset(p);
      }}
      customDateRange={range}
      onCustomDateRangeChange={(next) => {
        log("range", next);
        setRange(next);
      }}
      showComparison={comparison}
      onShowComparisonChange={(on) => {
        log("comparison", on);
        setComparison(on);
      }}
      previousRange={{
        start: new Date(2026, 7, 3, 9),
        end: new Date(2026, 7, 30, 18),
      }}
      calendarOpen={open}
      onCalendarOpenChange={(next) => {
        log("calendarOpen", next);
        setOpen(next);
      }}
    />
  );
}
