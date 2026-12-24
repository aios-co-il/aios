// Pure totals for the AI usage screen, from the rows of the ai_usage_summary RPC.
import type { Database } from "@/integrations/supabase/types";
import { sourceLabel } from "./sourceLabels";

export type AiUsageRow =
  Database["public"]["Functions"]["ai_usage_summary"]["Returns"][number];

export type UsageTotal = { key: string; calls: number; costUsd: number };

function addUp(rows: Array<AiUsageRow>, keyOf: (row: AiUsageRow) => string) {
  const totals = new Map<string, UsageTotal>();
  for (const row of rows) {
    const key = keyOf(row);
    const total = totals.get(key) ?? { key, calls: 0, costUsd: 0 };
    total.calls += Number(row.calls) || 0;
    total.costUsd += Number(row.cost_usd) || 0;
    totals.set(key, total);
  }
  return [...totals.values()].sort(
    (a, b) => b.costUsd - a.costUsd || b.calls - a.calls,
  );
}

/** Totals per use (Hebrew name), per model and overall, most expensive first. */
export function summarizeUsage(rows: Array<AiUsageRow>) {
  const byUse = addUp(rows, (row) => sourceLabel(row.source));
  const byModel = addUp(rows, (row) => row.model || "לא ידוע");
  const total = byUse.reduce(
    (sum, row) => ({
      calls: sum.calls + row.calls,
      costUsd: sum.costUsd + row.costUsd,
    }),
    { calls: 0, costUsd: 0 },
  );
  return { byUse, byModel, total };
}
