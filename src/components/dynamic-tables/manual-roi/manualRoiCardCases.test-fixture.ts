import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";

/** One rendering of the ROI card and what the user does in it. */
export interface RoiCardCase {
  spend: number;
  leads: number;
  currency: string;
  closures: number | null | undefined;
  revenue: number | null | undefined;
  readOnly: boolean;
  /** "none": crm-tables; "ok"/"fail": a shared-link save function. */
  saver: "none" | "ok" | "fail";
  invokeFails: boolean;
  tableId: string;
  open: boolean;
  /** Text typed per field, in order; "" clears it. */
  typing: Array<["closures" | "revenue", string]>;
  /** New initial values from a refetch, if any. */
  refetch?: [number | null, number | null];
}

/** One of the given values. */
function pick<T>(r: () => number, values: Array<T>): T {
  return values[Math.floor(r() * values.length)];
}

/** Builds the case for one seed. */
export function roiCardCase(seed: number): RoiCardCase {
  const r = prng(seed);
  const amounts = [null, undefined, 0, 3, 12, 1500, 40000.5];
  const texts = ["", "0", "4", "2.5", "12000", "-3", "7"];
  const typing: Array<["closures" | "revenue", string]> = [];
  const steps = Math.floor(r() * 4);
  for (let i = 0; i < steps; i++) {
    typing.push([r() < 0.5 ? "closures" : "revenue", pick(r, texts)]);
  }
  return {
    spend: pick(r, [0, 250, 3999.6, 12000]),
    leads: pick(r, [0, 1, 37, 1200]),
    currency: pick(r, ["₪", "$", ""]),
    closures: pick(r, amounts),
    revenue: pick(r, amounts),
    readOnly: r() < 0.25,
    saver: pick(r, ["none", "none", "ok", "fail"] as const),
    invokeFails: r() < 0.25,
    tableId: r() < 0.85 ? "table-1" : "",
    open: r() < 0.85,
    typing,
    refetch:
      r() < 0.25 ? [pick(r, [null, 5]), pick(r, [null, 900])] : undefined,
  };
}
