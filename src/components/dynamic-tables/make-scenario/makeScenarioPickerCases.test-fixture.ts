import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";
import type { MakeScenario } from "./makeScenarioTypes";

/** One rendering of the scenario picker and what the user does in it. */
export interface PickerCase {
  scenarios: Array<MakeScenario>;
  loading: boolean;
  scenarioId: string;
  /** Text typed into the free id input or the search box. */
  typed: string;
  open: boolean;
  /** Visible option index picked after the search, if any. */
  pick?: number;
  reopen: boolean;
}

const NAMES = ["Leads", "leads sync", "Sales", "SALES 2", "Ads", "דוח", ""];

/** Builds the case for one seed. */
export function pickerCase(seed: number): PickerCase {
  const r = prng(seed);
  const count = r() < 0.3 ? 0 : 1 + Math.floor(r() * 6);
  const scenarios: Array<MakeScenario> = [];
  for (let i = 0; i < count; i++) {
    const id = 10 + Math.floor(r() * 30);
    scenarios.push({
      id: r() < 0.5 ? id : String(id),
      name: NAMES[Math.floor(r() * NAMES.length)],
    } as MakeScenario);
  }
  const ids = ["", "12", "25", "99", "abc"];
  const typed = ["", "lea", "SAL", "1", "2", "x", "דו"];
  return {
    scenarios,
    loading: r() < 0.15,
    scenarioId: ids[Math.floor(r() * ids.length)],
    typed: typed[Math.floor(r() * typed.length)],
    open: r() < 0.8,
    pick: r() < 0.6 ? Math.floor(r() * 4) : undefined,
    reopen: r() < 0.4,
  };
}
