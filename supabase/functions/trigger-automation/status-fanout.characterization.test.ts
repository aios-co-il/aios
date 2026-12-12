// Characterization of status-fanout: 4,000 seeded cases run every function
// (fireLeadStatusChanged against a stubbed trigger-automation), and each
// result, thrown message and request is hashed into one digest. The digest
// was taken on the single-file status-fanout.ts before it was split.
import { assertEquals } from "jsr:@std/assert@1";

import {
  automationLoopKey,
  fanoutResult,
  fireLeadStatusChanged,
  firesStatusTriggers,
  leadStatusChange,
  leadStatusChangedRequest,
  stepDateColumns,
  type LeadStatusChange,
} from "./status-fanout.ts";
import {
  leadStatuses,
  loopKeyRequest,
  pick,
  reply,
  results,
  rng,
  stepConfig,
} from "./status-fanout-cases.test-fixture.ts";

const DIGEST =
  "1676b169af835910a10f333718466a2b12282af338495736b17a4b9336990388";

/** The value, or the message it threw. */
async function outcome(run: () => unknown): Promise<unknown> {
  try {
    return { ok: await run() };
  } catch (e) {
    return { threw: e instanceof Error ? e.message : String(e) };
  }
}

async function fire(r: () => number, change: LeadStatusChange) {
  const answer = reply(r);
  const sent: Array<unknown> = [];
  const saved = globalThis.fetch;
  globalThis.fetch = (input: string | URL | Request, init?: RequestInit) => {
    const headers = Object.fromEntries(new Headers(init?.headers));
    sent.push({
      url: String(input),
      method: init?.method,
      headers,
      body: init?.body,
    });
    return Promise.resolve(
      new Response(answer.body, { status: answer.status }),
    );
  };
  try {
    const context = {
      tenantId: pick(r, ["t-1", "t-2"]),
      depth: Math.floor(r() * 4),
      chain: pick(r, [[], ["a:lead-1"]]),
    };
    const result = await outcome(() => fireLeadStatusChanged(change, context));
    return { answer, sent, result };
  } finally {
    globalThis.fetch = saved;
  }
}

async function run(seed: number): Promise<string> {
  const r = rng(seed);
  const config = stepConfig(r);
  const now = new Date(
    Date.UTC(
      2026,
      Math.floor(r() * 12),
      1 + Math.floor(r() * 28),
      Math.floor(r() * 24),
    ),
  );
  const before = leadStatuses(r);
  const change = leadStatusChange(config, "lead-1", before);
  const loop = loopKeyRequest(r);
  const context = {
    tenantId: "t-1",
    depth: Math.floor(r() * 3),
    chain: ["x:lead-1"],
  };
  const someChange: LeadStatusChange = change ?? {
    leadId: "lead-2",
    kind: "pipeline_stage",
    oldStatus: null,
    newStatus: "won",
  };
  const fanResults = results(r);
  return JSON.stringify({
    config,
    dates: stepDateColumns(config, now),
    fires: firesStatusTriggers(config),
    before,
    change,
    loop: automationLoopKey(
      loop as never,
      pick(r, ["lead:lead-1", "client:c-1"]),
    ),
    request: leadStatusChangedRequest(someChange, context),
    fanResults,
    fanout: await outcome(() => fanoutResult(fanResults as never)),
    fire: await fire(r, someChange),
  });
}

async function sha256(text: string): Promise<string> {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(hash)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.test("status-fanout keeps its results, requests and errors", async () => {
  const saved = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"].map(
    (k) => [k, Deno.env.get(k)] as const,
  );
  Deno.env.set("SUPABASE_URL", "http://supabase.test");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");
  try {
    const outputs: Array<string> = [];
    for (let i = 1; i <= 4000; i++) {
      outputs.push(await run(i * 7919));
    }
    if (Deno.env.get("PRINT_CHARACTERIZATION")) {
      console.log(outputs.slice(0, 3).join("\n"));
    }
    assertEquals(await sha256(outputs.join("\n")), DIGEST);
  } finally {
    for (const [k, v] of saved) {
      if (v === undefined) {
        Deno.env.delete(k);
      } else {
        Deno.env.set(k, v);
      }
    }
  }
});
