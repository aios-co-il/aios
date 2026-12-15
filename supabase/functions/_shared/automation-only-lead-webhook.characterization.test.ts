/**
 * Characterization test for the automation-only lead webhook: seeded bodies,
 * payloads and database answers, with every query, rpc, fetch and result
 * folded into one digest. It was pinned on the code before the split.
 */
import { assertEquals } from "jsr:@std/assert@1";
import { fieldDataFromLeadWebhookBody } from "./automation-only-lead-webhook/fields.ts";
import { processAutomationOnlyLeadWebhook } from "./automation-only-lead-webhook/process.ts";
import { resolveLeadAlertAutomation } from "./automation-only-lead-webhook/resolve-automation.ts";
import { rng } from "./testing/seeded.ts";
import {
  type Call,
  recordingFetch,
  recordingSupabase,
} from "./automation-only-lead-webhook/world.test-fixture.ts";
import { seededWorld } from "./automation-only-lead-webhook/world-seed.test-fixture.ts";
import {
  seededBody,
  seededOptions,
  seededPayload,
  seededResolveArgs,
} from "./automation-only-lead-webhook/scenarios.test-fixture.ts";

const SEEDS = 4000;
const NOW = Date.UTC(2026, 11, 12, 3, 0, 0);
const EXPECTED =
  "87d1694ede71babf12dfdb914524bdd560545a18983e5d54e99e64c2028bdccd";

const sha = async (text: string) => {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
};

const settle = async (run: () => Promise<unknown>) => {
  try {
    return { ok: await run() };
  } catch (error) {
    return { threw: error instanceof Error ? error.message : error };
  }
};

Deno.test("automation-only lead webhook: seeded behaviour digest", async () => {
  const realNow = Date.now;
  const realFetch = globalThis.fetch;
  const realError = console.error;
  Date.now = () => NOW;
  console.error = () => {};
  const lines: Array<string> = [];
  try {
    for (let seed = 1; seed <= SEEDS; seed++) {
      const r = rng(seed);
      const fields = fieldDataFromLeadWebhookBody(
        seededBody(r),
        seededPayload(r),
      );

      const world = seededWorld(seed);
      const resolveLog: Array<Call> = [];
      const args = seededResolveArgs(seed);
      const resolved = await settle(() =>
        resolveLeadAlertAutomation(
          recordingSupabase(world, resolveLog),
          args.tenantId,
          args.explicit,
          args.payloadClientId,
        ),
      );

      const log: Array<Call> = [];
      globalThis.fetch = recordingFetch(world, log) as typeof fetch;
      const config = (world.triggerStep?.configuration ?? {}) as Record<
        string,
        unknown
      >;
      const options = seededOptions(seed, config);
      const result = await settle(() =>
        processAutomationOnlyLeadWebhook(
          recordingSupabase(world, log),
          "https://db.test",
          "service-key",
          options as never,
        ),
      );
      lines.push(
        JSON.stringify([seed, fields, resolveLog, resolved, log, result]),
      );
    }
  } finally {
    Date.now = realNow;
    globalThis.fetch = realFetch;
    console.error = realError;
  }
  const outcomes = new Set(
    lines.map((l) => JSON.parse(l)[5].ok?.status ?? "threw"),
  );
  assertEquals([...outcomes].sort(), [200, 403, 502, "threw"].sort() as never);
  assertEquals(await sha(lines.join("\n")), EXPECTED);
});
