import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";
import { GA_DATE_PRESET_OPTIONS } from "./gaDatePresetOptions";
import type { GaDatePreset } from "./gaDatePreset";

/** One rendering of the period filters and what the user does in it. */
export interface GaFiltersCase {
  external: boolean;
  preset: GaDatePreset;
  comparison: boolean;
  from?: Date;
  to?: Date;
  calendarOpen: boolean;
  mobile: boolean;
  /** Option index picked in the period menu, if any. */
  pick?: number;
  /** Day buttons clicked in the open calendar, by index. */
  days: Array<number>;
  toggleComparison: boolean;
  openCalendar: boolean;
}

/** A date in late 2026, a whole number of days after 1.9.2026. */
function day(r: () => number): Date {
  return new Date(2026, 8, 1 + Math.floor(r() * 90), 0, 0, 0);
}

/** Builds the case for one seed. */
export function gaFiltersCase(seed: number): GaFiltersCase {
  const r = prng(seed);
  const presets = GA_DATE_PRESET_OPTIONS.map((o) => o.value);
  const preset = (
    r() < 0.45
      ? "custom"
      : r() < 0.1
        ? "not_a_preset"
        : presets[Math.floor(r() * presets.length)]
  ) as GaDatePreset;
  const from = r() < 0.6 ? day(r) : undefined;
  const to = from && r() < 0.7 ? day(r) : undefined;
  return {
    external: r() < 0.3,
    preset,
    comparison: r() < 0.5,
    from,
    to,
    calendarOpen: r() < 0.4,
    mobile: r() < 0.5,
    pick: r() < 0.4 ? Math.floor(r() * presets.length) : undefined,
    days: r() < 0.6 ? [Math.floor(r() * 20), Math.floor(r() * 30)] : [],
    toggleComparison: r() < 0.5,
    openCalendar: r() < 0.5,
  };
}
