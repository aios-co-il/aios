// Characterization of shabbat-hold: 4,000 seeded cases (see
// shabbat-hold-cases.test-fixture.ts) run holdTaskNotificationForShabbat and
// heldPeerNotification, and each result, thrown error, query and log line is
// hashed into one digest, taken on the single-file shabbat-hold.ts before it
// was split.
import { assertEquals } from "jsr:@std/assert@1";

import {
  heldPeerNotification,
  holdTaskNotificationForShabbat,
} from "./shabbat-hold.ts";
import {
  decision,
  fakeClient,
  now,
  requestBody,
  rng,
  world,
} from "./shabbat-hold-cases.test-fixture.ts";

const DIGEST =
  "668c5c5051e6b505100e66f92ecfe2dc916e203122d89c848bb7f0040b678b43";

async function run(seed: number): Promise<string> {
  const r = rng(seed);
  const body = requestBody(r);
  const at = now(r);
  const answer = decision(r);
  const calls: Array<unknown> = [];
  const asked: Array<unknown> = [];
  const client = fakeClient(world(r), calls);
  const logs: Array<string> = [];
  const saved = console.error;
  console.error = (...args: Array<unknown>) =>
    logs.push(args.map(String).join(" "));
  let result: unknown;
  try {
    result = await holdTaskNotificationForShabbat(client as never, body, {
      authorizeTenant: (tenantId) => {
        asked.push(tenantId);
        return Promise.resolve(answer);
      },
      now: at,
    });
  } catch (e) {
    result = { threw: e instanceof Error ? e.message : JSON.stringify(e) };
  } finally {
    console.error = saved;
  }
  const peer = heldPeerNotification(body);
  return JSON.stringify({ body, at, result, asked, calls, logs, peer });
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
  "shabbat-hold keeps its answers, queries and queued rows",
  async () => {
    const outputs: Array<string> = [];
    for (let i = 1; i <= 4000; i++) {
      outputs.push(await run(i * 7919));
    }
    if (Deno.env.get("PRINT_CHARACTERIZATION")) {
      const tally: Record<string, number> = {};
      for (const o of outputs) {
        const key =
          JSON.stringify(JSON.parse(o).result)?.slice(0, 90) ?? "null";
        tally[key] = (tally[key] ?? 0) + 1;
      }
      console.log(tally);
    }
    assertEquals(await sha256(outputs.join("\n")), DIGEST);
  },
);
