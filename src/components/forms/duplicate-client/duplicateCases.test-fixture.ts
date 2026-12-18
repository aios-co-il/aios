/* eslint-disable @typescript-eslint/no-explicit-any -- loose fake answers */
import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";

/** The current case and everything the dialog did. */
export const dc: { c: any; log: Array<string> } = { c: null, log: [] };

/** Records one observable effect. */
export function rec(kind: string, v?: unknown) {
  dc.log.push(kind + " " + JSON.stringify(v ?? null));
}

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: Array<T>): T {
  return list[Math.floor(r() * list.length)];
}

/** One seeded case: the client, the answer and what the flow does. */
export function makeDuplicateCase(seed: number): any {
  const r = prng(seed * 5003 + 29);
  return {
    client: pickOf(r, [null, { id: "c-1", name: "אקמי" }]),
    inline: r() < 0.3,
    withCallback: r() < 0.7,
    tenantId: pickOf(r, ["t-1", null]),
    name: pickOf(r, [null, "", "   ", "לקוח חדש ", "X"]),
    toggles: ["contacts", "team", "credentials"].filter(() => r() < 0.4),
    answer: pickOf(r, [
      { data: { newClientId: "c-2", stats: {} }, error: null },
      {
        data: {
          newClientId: "c-2",
          stats: { contacts: 2, team: 1, credentials: 3 },
        },
        error: null,
      },
      {
        data: { newClientId: "c-3", stats: { contacts: 0, team: 4 } },
        error: null,
      },
      { data: { newClientId: "c-4" }, error: null },
      { data: { error: "אין הרשאה" }, error: null },
      { data: null, error: { message: "boom" } },
      { data: null, error: {} },
    ]),
    end: pickOf(r, ["submit", "submit", "cancel", null]),
    reopen: r() < 0.3,
  };
}

/** The fake functions.invoke. */
export async function fakeInvoke(name: string, opts: unknown) {
  rec("invoke " + name, opts);
  return dc.c.answer;
}
