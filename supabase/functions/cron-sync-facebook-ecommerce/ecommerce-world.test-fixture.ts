/**
 * A seeded world for the cron-sync-facebook-ecommerce characterization test:
 * the ecommerce tables, the request body, and what every outside call
 * answers, all drawn from one seed so a run is the same each time.
 */
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";

export const SUPABASE_URL = "https://this-project.supabase.co";

/** mulberry32: a small seeded generator in [0, 1). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rnd: () => number, items: ReadonlyArray<T>): T {
  return items[Math.floor(rnd() * items.length)];
}

const HISTORY = [undefined, "2026-01-01", "2026-11-01", "2026-11-20"];
const THROUGH = [
  undefined,
  "2026-11-10",
  "2026-11-23",
  "2026-11-24",
  "2026-11-25",
];
const LOOKBACK = [undefined, "2026-11-24", "2026-11-25"];
const TYPES = ["facebook_ecommerce", "facebook_ecommerce", "facebook_insights"];
const ACTIVE = [true, true, null, false];

function table(rnd: () => number, i: number) {
  const settings =
    rnd() < 0.15
      ? null
      : {
          scheduled_history_from: pick(rnd, HISTORY),
          scheduled_synced_through: pick(rnd, THROUGH),
          scheduled_lookback_on: pick(rnd, LOOKBACK),
        };
  return {
    id: `t${i}`,
    tenant_id: `tenant-${i % 2}`,
    name: `Table ${i}`,
    integration_type: pick(rnd, TYPES),
    campaign_active: pick(rnd, ACTIVE),
    integration_settings: settings,
  };
}

const BODIES = [
  undefined,
  "{}",
  "not json",
  JSON.stringify({ batch_offset: 0 }),
  JSON.stringify({ batch_offset: 1 }),
  JSON.stringify({ batch_offset: 3 }),
  JSON.stringify({ batch_offset: "x" }),
];

/** One sync answer: status and body text, or null for a network error. */
function syncAnswer(rnd: () => number): [number, string] | null {
  const kind = rnd();
  if (kind < 0.55) {
    return [
      200,
      JSON.stringify({ success: true, records_synced: Math.floor(rnd() * 40) }),
    ];
  }
  if (kind < 0.75) {
    return [
      500,
      JSON.stringify({ error: `sync failed ${Math.floor(rnd() * 9)}` }),
    ];
  }
  if (kind < 0.85) {
    return [400, JSON.stringify({ error: "bad table", code: "E1" })];
  }
  if (kind < 0.93) {
    return [200, "<html>ok</html>"];
  }
  return null;
}

/** The world of one seed: the fake HTTP, the request, and the sync cost in ms. */
export function world(seed: number, tick: (ms: number) => void) {
  const rnd = rng(seed);
  const tables = Array.from({ length: Math.floor(rnd() * 6) }, (_, i) =>
    table(rnd, i),
  );
  const body = pick(rnd, BODIES);
  const syncMs = pick(rnd, [0, 5_000, 20_000, 60_000]);
  const failing: Record<string, string> = {};
  if (rnd() < 0.08) {
    failing.crm_tables = "tables unavailable";
  }
  if (rnd() < 0.15) {
    failing.kick_internal_function = "kick secrets missing";
  }
  const pulseOk = rnd() < 0.8;
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables: { crm_tables: tables },
    rpc: { kick_internal_function: () => 7 },
    failing,
  });
  async function fetch(input: string | URL | Request, init?: RequestInit) {
    const url = input instanceof Request ? input.url : String(input);
    if (url.endsWith("/functions/v1/sync-facebook-ecommerce")) {
      await http.fetch(input, init);
      tick(syncMs);
      const answer = syncAnswer(rnd);
      if (!answer) {
        throw new TypeError("network down");
      }
      return new Response(answer[1], { status: answer[0] });
    }
    if (url.endsWith("/functions/v1/campaign-pulse-snapshot")) {
      await http.fetch(input, init);
      return pulseOk
        ? Response.json({ ok: true })
        : new Response("pulse broke", { status: 500 });
    }
    return http.fetch(input, init);
  }
  return { http, fetch, body };
}
