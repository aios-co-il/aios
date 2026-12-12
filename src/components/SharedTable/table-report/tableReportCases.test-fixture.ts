/* eslint-disable @typescript-eslint/no-explicit-any -- loose seeded answers */
import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";

/** The current case and every distinct prop set the children got. */
export const tr: { c: any; log: Array<string>; last: Map<string, string> } = {
  c: null,
  log: [],
  last: new Map(),
};

/** Records a child's props when they differ from its last render. */
export function logTrProps(name: string, props: Record<string, unknown>) {
  const text = JSON.stringify(props, (_k, v) =>
    typeof v === "function" ? "fn" : v,
  );
  if (tr.last.get(name) !== text) {
    tr.last.set(name, text);
    tr.log.push(name + " " + text);
  }
}

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(r() * list.length)];
}

const TABLE = { id: "t1", name: "דוח", integration_type: "facebook_insights" };

/** A seeded useSharedTableData answer. */
export function tableDataAnswer(r: () => number): any {
  return {
    data: pickOf(r, [
      undefined,
      {},
      { error: "nope" },
      { table: TABLE, records: [] },
      { table: { ...TABLE, integration_type: "ahrefs" } },
    ]),
    isLoading: r() < 0.15,
    isFetching: r() < 0.3,
    error: pickOf(r, [null, null, new Error("token_expired"), "plain"]),
    rangeRefused: r() < 0.2,
    lastTable: pickOf(r, [null, TABLE]),
    gscLoading: r() < 0.3,
  };
}

/** One seeded report: props, the answers in turn and the clicks. */
export function tableReportCase(seed: number): any {
  const r = prng(seed * 3331 + 1);
  return {
    initialDateFilter: pickOf(r, [undefined, "this_month"]),
    hosted: r() < 0.35,
    summaryOnly: pickOf(r, [undefined, true, false]),
    answers: Array.from({ length: 4 }, () => tableDataAnswer(r)),
    clicks: Array.from({ length: 4 }, () => r()),
  };
}
