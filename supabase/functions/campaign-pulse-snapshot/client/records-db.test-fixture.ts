/* eslint-disable @typescript-eslint/no-explicit-any */
/** A seeded random source, so every run builds the same scenarios. */
export function seeded(seed: number) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** crm_records reads as fetchCampaignLevelRecords makes them, with a query log. */
export function recordsDb(rows: Array<any>, log: Array<string>) {
  return {
    from(table: string) {
      const filters: Array<(row: any) => boolean> = [];
      let window = [0, Infinity];
      const q: any = {
        select: () => q,
        in: (column: string, values: Array<unknown>) => (
          filters.push((row) => values.includes(row[column])),
          q
        ),
        or: () => (
          filters.push((row) =>
            [undefined, null, "campaign"].includes(row.data?.entity_level),
          ),
          q
        ),
        gte: (_column: string, ymd: string) => (
          filters.push((row) => String(row.data?.date) >= ymd),
          q
        ),
        order: () => q,
        range: (from: number, to: number) => ((window = [from, to]), q),
        then(resolve: (v: unknown) => unknown) {
          log.push(`${table}:${filters.length}:${window.join("-")}`);
          const data = rows
            .filter((row) => filters.every((f) => f(row)))
            .slice(window[0], window[1] + 1);
          return Promise.resolve({ data, error: null }).then(resolve);
        },
      };
      return q;
    },
  };
}
