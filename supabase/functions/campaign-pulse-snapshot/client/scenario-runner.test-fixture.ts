/* eslint-disable @typescript-eslint/no-explicit-any */
type Build = (ctx: any, client: any) => Promise<unknown>;
type Scenario = {
  ctx: any;
  client: any;
  log: Array<string>;
};

/**
 * Runs `build` on `count` scenarios with fetch and console stubbed, and
 * returns everything observable: rows or errors, off-report spend, Meta
 * budget, record reads, logs and fetched URLs.
 */
export async function runScenarios(
  scenario: (seed: number) => Scenario,
  build: Build,
  count: number,
  nowMs: number,
) {
  const seen: Array<unknown> = [];
  const original = {
    fetch: globalThis.fetch,
    log: console.log,
    error: console.error,
    now: Date.now,
  };
  const out: Array<unknown> = [];
  Date.now = () => nowMs;
  globalThis.fetch = (input: any) => {
    out.push(["fetch", String(input)]);
    return Promise.resolve(new Response(JSON.stringify({ data: [] })));
  };
  console.log = (...args: Array<unknown>) => out.push(["log", args]);
  console.error = (...args: Array<unknown>) =>
    out.push(["error", String(args[0])]);
  try {
    for (let seed = 1; seed <= count; seed++) {
      const { ctx, client, log } = scenario(seed);
      out.length = 0;
      let row: unknown;
      try {
        row = await build(ctx, client);
      } catch (error) {
        row = { threw: String(error) };
      }
      seen.push({
        row,
        off: [...ctx.offReportSpendByClient],
        calls: ctx.metaBudget.calls,
        reads: log,
        out: [...out],
      });
    }
  } finally {
    Object.assign(globalThis, { fetch: original.fetch });
    console.log = original.log;
    console.error = original.error;
    Date.now = original.now;
  }
  return seen;
}

/** A sha-256 hex digest of the JSON of `value`. */
export async function digestOf(value: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
