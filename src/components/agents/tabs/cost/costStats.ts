import { format, subDays } from "date-fns";

export type CostRange = "7d" | "30d";

/** The `agent_action_log` columns the cost dashboard reads. */
export type CostLogRow = {
  created_at: string;
  status: string;
  tokens_in: number | null;
  tokens_out: number | null;
  cost_usd: number | null;
  duration_ms: number | null;
  model: string | null;
  action_type: string;
};

type Bucket = { cost: number; tokens: number; calls: number };
export type DayBucket = Bucket & { date: string };
export type ModelBucket = Bucket & { model: string };

/** How many days a range covers. */
export function daysOf(range: CostRange) {
  return range === "7d" ? 7 : 30;
}

/**
 * Totals, a per-day series (every day of the range, empty ones included, so
 * the chart has no gaps) and a per-model breakdown, costliest first.
 */
export function summarizeCost(rows: Array<CostLogRow>, days: number) {
  const totals = {
    tokensIn: 0,
    tokensOut: 0,
    costUsd: 0,
    durationMs: 0,
    errors: 0,
  };
  const byDay: Record<string, DayBucket> = {};
  const byModel: Record<string, ModelBucket> = {};
  for (let i = 0; i < days; i++) {
    const date = format(subDays(new Date(), days - 1 - i), "yyyy-MM-dd");
    byDay[date] = { date, cost: 0, tokens: 0, calls: 0 };
  }

  for (const row of rows) {
    const tokensIn = row.tokens_in || 0;
    const tokensOut = row.tokens_out || 0;
    const cost = Number(row.cost_usd) || 0;
    totals.tokensIn += tokensIn;
    totals.tokensOut += tokensOut;
    totals.costUsd += cost;
    totals.durationMs += row.duration_ms || 0;
    if (row.status === "error") {
      totals.errors++;
    }
    const date = format(new Date(row.created_at), "yyyy-MM-dd");
    addTo(
      (byDay[date] ||= { date, cost: 0, tokens: 0, calls: 0 }),
      cost,
      tokensIn + tokensOut,
    );
    const model = row.model || "—";
    addTo(
      (byModel[model] ||= { model, cost: 0, tokens: 0, calls: 0 }),
      cost,
      tokensIn + tokensOut,
    );
  }

  return {
    ...totals,
    calls: rows.length,
    byDay: Object.values(byDay).sort((a, b) => a.date.localeCompare(b.date)),
    byModel: Object.values(byModel).sort((a, b) => b.cost - a.cost),
  };
}

export type CostStats = ReturnType<typeof summarizeCost>;

/** Count one call into a bucket. */
function addTo(bucket: Bucket, cost: number, tokens: number) {
  bucket.cost += cost;
  bucket.tokens += tokens;
  bucket.calls += 1;
}

/** Dollars with four decimals. */
export function formatUsd(n: number) {
  return `$${n.toFixed(4)}`;
}

/** A number with Hebrew digit grouping. */
export function formatCount(n: number) {
  return n.toLocaleString("he-IL");
}
