// Seeded inputs for status-fanout's characterization test: step settings,
// lead statuses, loop-key requests, trigger-automation results and replies.
export function rng(seed: number): () => number {
  let s = Math.imul(seed + 1, 2654435761) >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

export function pick<T>(r: () => number, items: ReadonlyArray<T>): T {
  return items[Math.floor(r() * items.length)];
}

const ODD = [undefined, null, "", 0, 1, true, false, {}, []];
const STATUSES = ["new", "contacted", "won", "lost"];

/** A value of the given kinds, or an odd one now and then. */
function value(r: () => number, kinds: ReadonlyArray<unknown>): unknown {
  return r() < 0.15 ? pick(r, ODD) : pick(r, kinds);
}

export function stepConfig(r: () => number): Record<string, unknown> {
  const config: Record<string, unknown> = {
    entity: value(r, [undefined, "lead", "lead", "client", "task"]),
    status: value(r, STATUSES),
    status_field: value(r, ["response_status", "status", undefined]),
    fire_status_triggers: value(r, [true, true, false, "true"]),
    update_field: value(r, ["none", "contact_date", "won_at", undefined]),
    update_field_value: value(r, ["today", "today", "yesterday", undefined]),
  };
  for (const key of Object.keys(config)) {
    if (r() < 0.1) {
      delete config[key];
    }
  }
  return config;
}

export function leadStatuses(r: () => number) {
  return {
    status: pick(r, [...STATUSES, null]),
    response_status: pick(r, [...STATUSES, null]),
  };
}

export function loopKeyRequest(r: () => number): Record<string, unknown> {
  return {
    trigger_type: value(r, ["lead_status_changed", "new_lead", undefined]),
    automationId: value(r, ["auto-1", "auto-2", undefined]),
    data: pick(r, [
      null,
      undefined,
      {},
      { new_status: value(r, STATUSES) },
      { new_status: value(r, STATUSES) },
    ]),
  };
}

function result(r: () => number): unknown {
  return pick(r, [
    null,
    { success: true },
    { success: true },
    { success: true, skipped: true },
    { success: false },
    { success: false, error: value(r, ["boom", "no lead"]) },
    { error: value(r, ["rejected", ""]) },
    { skipped: true },
    {},
  ]);
}

export function results(r: () => number): unknown {
  if (r() < 0.1) {
    return undefined;
  }
  return Array.from({ length: Math.floor(r() * 4) }, () => result(r));
}

/** trigger-automation's answer: status and body text. */
export function reply(r: () => number): { status: number; body: string } {
  const status = pick(r, [200, 200, 200, 400, 401, 500]);
  const body = pick(r, [
    () => JSON.stringify({ results: results(r) }),
    () => JSON.stringify({ error: value(r, ["denied", "loop"]) }),
    () => "not json",
    () => "{}",
  ])();
  return { status, body };
}
