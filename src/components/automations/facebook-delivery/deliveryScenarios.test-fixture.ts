/**
 * Seeded scenarios for the Facebook delivery-mode section: the props, the
 * stored settings each read returns, the subscribe replies, and the clicks
 * to play.
 */
export type Step =
  | { kind: "mode"; webhook: boolean }
  | { kind: "subscribe" }
  | { kind: "copy" }
  | { kind: "props" };

export interface Scenario {
  props: { integrationId?: string; pageId?: string; pageName?: string };
  reads: Array<unknown>;
  replies: Array<unknown>;
  steps: Array<Step>;
}

const SETTINGS = [
  null,
  { settings: null },
  { settings: {} },
  { settings: { delivery_mode: "webhook", other: 1 } },
  { settings: { delivery_mode: "pull" } },
  {
    settings: {
      delivery_mode: "webhook",
      page_subscriptions: {
        p1: { status: "subscribed", subscribed_at: "2026-12-01T10:30:00Z" },
        p2: { status: "failed" },
      },
    },
  },
  { settings: { delivery_mode: "WEBHOOK", page_subscriptions: { p1: {} } } },
];
const PROPS = [
  {},
  { integrationId: "int-1" },
  { integrationId: "int-1", pageId: "p1", pageName: "דף ראשי" },
  { integrationId: "int-1", pageId: "p2" },
  { integrationId: "int-1", pageId: "p3", pageName: "" },
  { pageId: "p1" },
];

function rng(seed: number): () => number {
  // Spread small seeds over the whole range, or the first draws stay tiny.
  let s = Math.imul(seed + 1, 2654435761) >>> 0 || 1;
  return () => {
    s = (s * 69069 + 1) >>> 0;
    return s / 2 ** 32;
  };
}

function pick<T>(r: () => number, items: ReadonlyArray<T>): T {
  return items[Math.floor(r() * items.length)];
}

function reply(r: () => number): unknown {
  return pick(r, [
    "throw",
    "throw-empty",
    { data: null, error: { message: "edge failed" } },
    { data: null, error: { message: "" } },
    { data: { error: "no permission" }, error: null },
    { data: { ok: true }, error: null },
    { data: null, error: null },
  ]);
}

function step(r: () => number): Step {
  const roll = r();
  if (roll < 0.35) {
    return { kind: "mode", webhook: r() < 0.6 };
  }
  if (roll < 0.7) {
    return { kind: "subscribe" };
  }
  if (roll < 0.85) {
    return { kind: "copy" };
  }
  return { kind: "props" };
}

/** Build scenario `seed`; the same seed always gives the same scenario. */
export function scenario(seed: number): Scenario {
  const r = rng(seed + 5);
  return {
    props: pick(r, PROPS),
    reads: Array.from({ length: 1 + Math.floor(r() * 4) }, () =>
      pick(r, SETTINGS),
    ),
    replies: Array.from({ length: 3 }, () => reply(r)),
    steps: Array.from({ length: 2 + Math.floor(r() * 7) }, () => step(r)),
  };
}
