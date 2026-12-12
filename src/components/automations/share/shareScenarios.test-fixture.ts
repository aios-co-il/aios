/**
 * Seeded scenarios for the share dialog: the tenants, existing shares and
 * clone replies, and the searches, toggles and clicks to play.
 */
export type Step =
  | { kind: "search"; text: string }
  | { kind: "toggle"; index: number }
  | { kind: "clone" }
  | { kind: "cancel" }
  | { kind: "reopen" };

export interface Scenario {
  automation: { id?: string; name?: string } | null;
  tenants:
    | Array<{ id: string; name?: string | null; slug?: string | null }>
    | undefined;
  tenantsLoading: boolean;
  shares: { data: unknown; error: unknown };
  token: string | null;
  replies: Array<unknown>;
  steps: Array<Step>;
}

const TENANTS = [
  { id: "src", name: "Source", slug: "src" },
  { id: "t1", name: "Acme Dental", slug: "acme" },
  { id: "t2", name: "Beta Fitness", slug: null },
  { id: "t3", name: null, slug: "gamma-bakery" },
  { id: "t4", name: "דלתא סטודיו", slug: "delta" },
  { id: "t5", name: "ACME two" },
];
const SEARCHES = ["", "  ", "acme", "ACME", "bak", "דלתא", "zzz", " beta "];

function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1103515245 + 12345) >>> 0;
    return s / 2 ** 32;
  };
}

function pick<T>(r: () => number, items: ReadonlyArray<T>): T {
  return items[Math.floor(r() * items.length)];
}

function reply(r: () => number): unknown {
  const roll = r();
  if (roll < 0.1) {
    return "throw";
  }
  if (roll < 0.2) {
    return { data: null, error: { message: "edge failed" } };
  }
  if (roll < 0.3) {
    return { data: pick(r, [null, {}, { results: [] }]), error: null };
  }
  const results = Array.from({ length: 1 + Math.floor(r() * 3) }, (_, i) =>
    r() < 0.6
      ? { tenant_id: `t${i}`, success: true }
      : {
          tenant_id: `t${i}`,
          success: false,
          error: pick(r, ["denied", "exists"]),
        },
  );
  return { data: { results }, error: null };
}

function step(r: () => number): Step {
  const roll = r();
  if (roll < 0.2) {
    return { kind: "search", text: pick(r, SEARCHES) };
  }
  if (roll < 0.6) {
    return { kind: "toggle", index: Math.floor(r() * 5) };
  }
  if (roll < 0.85) {
    return { kind: "clone" };
  }
  return { kind: r() < 0.5 ? "cancel" : "reopen" };
}

/** Build scenario `seed`; the same seed always gives the same scenario. */
export function scenario(seed: number): Scenario {
  const r = rng(seed + 11);
  const tenants = r() < 0.1 ? undefined : TENANTS.filter(() => r() < 0.75);
  return {
    automation: pick(r, [
      { id: "a1", name: "Lead alert" },
      { id: "a1", name: "Lead alert" },
      { name: "no id" },
      null,
    ]),
    tenants,
    tenantsLoading: r() < 0.1,
    shares:
      r() < 0.15
        ? { data: null, error: new Error("rls") }
        : {
            data: r() < 0.2 ? null : [{ tenant_id: "t1" }, { tenant_id: "t4" }],
            error: null,
          },
    token: r() < 0.85 ? "tok" : null,
    replies: Array.from({ length: 3 }, () => reply(r)),
    steps: Array.from({ length: 3 + Math.floor(r() * 7) }, () => step(r)),
  };
}
