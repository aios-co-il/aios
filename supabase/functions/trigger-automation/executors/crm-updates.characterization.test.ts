// Characterization of the add-lead-update and add-client-update executors:
// 3,000 seeded cases each (see crm-updates-cases.test-fixture.ts); results or
// errors, every query, insert and RPC call and the log lines are hashed into
// one digest, taken on the single-file crm-updates.ts before it was split
// and re-pinned when the lead read gained its tenant_id filter.
import { assertEquals } from "jsr:@std/assert@1";

import {
  config,
  data,
  fakeClient,
  pick,
  rng,
  TENANT,
  world,
} from "./crm-updates-cases.test-fixture.ts";
import { executeAddClientUpdate, executeAddLeadUpdate } from "./crm-updates.ts";

const DIGEST =
  "bf0bc1dfd57e02e5d2bb8e353316da00f65ffee172bb0fbf7bf0d1bdd114ef63";

async function run(seed: number): Promise<string> {
  const r = rng(seed);
  const execute = pick(r, [executeAddLeadUpdate, executeAddClientUpdate]);
  const settings = config(r);
  const values = data(r);
  const tables = world(r);
  const calls: Array<unknown> = [];
  const logs: Array<string> = [];
  const saved = console.error;
  console.error = (...args: Array<unknown>) =>
    logs.push(
      args
        .map((a) => (a instanceof Error ? a.message : JSON.stringify(a)))
        .join(" "),
    );
  let result: unknown;
  try {
    result = await execute(fakeClient(tables, calls), settings, values, TENANT);
  } catch (e) {
    result = { threw: e instanceof Error ? e.message : String(e) };
  } finally {
    console.error = saved;
  }
  return JSON.stringify({
    fn: execute.name,
    settings,
    values,
    tables,
    result,
    calls,
    logs,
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

Deno.test(
  "crm-updates executors keep their queries, writes and answers",
  async () => {
    // The executors' output depends on APP_URL; CI sets it, so the digest
    // pins it unset.
    const savedAppUrl = Deno.env.get("APP_URL");
    Deno.env.delete("APP_URL");
    const outputs: Array<string> = [];
    try {
      for (let i = 1; i <= 6000; i++) {
        outputs.push(await run(i * 7919));
      }
    } finally {
      if (savedAppUrl !== undefined) {
        Deno.env.set("APP_URL", savedAppUrl);
      }
    }
    if (Deno.env.get("PRINT_CHARACTERIZATION")) {
      const tally: Record<string, number> = {};
      for (const o of outputs) {
        const p = JSON.parse(o);
        const key = `${p.fn} ${JSON.stringify(p.result).slice(0, 70)}`;
        tally[key] = (tally[key] ?? 0) + 1;
      }
      console.log(tally);
    }
    assertEquals(await sha256(outputs.join("\n")), DIGEST);
  },
);
