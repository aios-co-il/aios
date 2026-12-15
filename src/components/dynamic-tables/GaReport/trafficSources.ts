import { getRevenueFromData } from "@/lib/adsMetrics";
import { toNumber, type GaRecord } from "./gaRecord";

/** One traffic source's totals over the selected period. */
export interface TrafficSource {
  name: string;
  sessions: number;
  users: number;
  newUsers: number;
  pageviews: number;
  bounceRate: number;
  avgDuration: number;
  conversions: number;
  addToCart: number;
  purchases: number;
  purchaseValue: number;
}

/** Running sums for one source; bounce rate and duration are averaged later. */
type SourceSums = Omit<TrafficSource, "name"> & { bounceCount: number };

/** Hebrew labels for GA's direct, untagged and unavailable sources. */
export function normalizeSourceName(name: string): string {
  if (!name) {
    return "מקור לא ידוע";
  }
  const lowerName = name.toLowerCase();
  if (
    lowerName === "(not set)" ||
    lowerName === "not set" ||
    lowerName === "(direct) / (none)"
  ) {
    return "תנועה ישירה (Direct)";
  }
  if (lowerName === "null / null" || lowerName === "(not set) / (not set)") {
    return "מקור לא ידוע";
  }
  if (lowerName.includes("data not available")) {
    return "מידע לא זמין";
  }
  return name;
}

/** The source / medium label of one row. */
function sourceLabel(r: GaRecord): string {
  return normalizeSourceName(
    r.data.source_medium ||
      (r.data.source && r.data.medium
        ? `${r.data.source} / ${r.data.medium}`
        : r.data.source) ||
      "Unknown",
  );
}

/** Adds one row to its source's sums. */
function addRow(sums: SourceSums, r: GaRecord) {
  sums.sessions += toNumber(r.data.sessions);
  sums.users += toNumber(r.data.users);
  sums.newUsers += toNumber(r.data.new_users);
  sums.pageviews += toNumber(r.data.pageviews);
  sums.bounceRate += toNumber(r.data.bounce_rate);
  sums.bounceCount += 1;
  sums.avgDuration += toNumber(r.data.avg_session_duration);
  sums.conversions += toNumber(
    r.data.conversions ?? r.data.transactions ?? r.data.purchases,
  );
  sums.addToCart += toNumber(r.data.add_to_cart ?? r.data.add_to_carts);
  sums.purchases += toNumber(
    r.data.purchases ?? r.data.transactions ?? r.data.conversions,
  );
  sums.purchaseValue += getRevenueFromData(r.data);
}

/** Totals per source, busiest first, with bounce rate and duration averaged. */
export function aggregateTrafficSources(
  sourceRecords: Array<GaRecord>,
): Array<TrafficSource> {
  const sourceMap = new Map<string, SourceSums>();
  for (const r of sourceRecords) {
    const name = sourceLabel(r);
    const existing = sourceMap.get(name) || emptySums();
    addRow(existing, r);
    sourceMap.set(name, existing);
  }
  return Array.from(sourceMap.entries())
    .map(([name, { bounceCount, ...data }]) => ({
      name,
      ...data,
      bounceRate: bounceCount > 0 ? data.bounceRate / bounceCount : 0,
      avgDuration: bounceCount > 0 ? data.avgDuration / bounceCount : 0,
    }))
    .sort((a, b) => b.sessions - a.sessions);
}

/** Zeroed sums for a new source. */
function emptySums(): SourceSums {
  return {
    sessions: 0,
    users: 0,
    newUsers: 0,
    pageviews: 0,
    bounceRate: 0,
    bounceCount: 0,
    avgDuration: 0,
    conversions: 0,
    addToCart: 0,
    purchases: 0,
    purchaseValue: 0,
  };
}
