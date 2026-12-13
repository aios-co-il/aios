// Characterization of executeCreateTask: 3,000 seeded cases (see
// create-task-cases.test-fixture.ts) with the clock pinned; each result or
// error, every query and the inserted row are hashed into one digest, taken
// on the single-file create-task.ts before it was split.
import { assertEquals } from "jsr:@std/assert@1";

import {
  config,
  data,
  fakeClient,
  pick,
  rng,
  world,
} from "./create-task-cases.test-fixture.ts";
import { executeCreateTask } from "./create-task.ts";

const DIGEST =
  "98c3987a4c60c93c9351c0e3f54b91108fe80233447d858a118ce95267138181";

const NOW = Date.UTC(2026, 11, 12, 22, 30);

async function run(seed: number): Promise<string> {
  const r = rng(seed);
  const settings = config(r);
  const values = data(r);
  const tables = world(r);
  const tenantId = pick(r, ["t-1", "t-2"]);
  const calls: Array<unknown> = [];
  const logs: Array<string> = [];
  const saved = console.error;
  console.error = (...args: Array<unknown>) => logs.push(JSON.stringify(args));
  let result: unknown;
  try {
    result = await executeCreateTask(
      fakeClient(tables, calls),
      settings,
      values,
      tenantId,
    );
  } catch (e) {
    result = { threw: e instanceof Error ? e.message : String(e) };
  } finally {
    console.error = saved;
  }
  return JSON.stringify({ settings, values, tables, result, calls, logs });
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
  "executeCreateTask keeps its queries, task rows and answers",
  async () => {
    const RealDate = Date;
    class FixedDate extends RealDate {
      constructor(...args: Array<unknown>) {
        if (args.length === 0) {
          super(NOW);
        } else {
          super(...(args as [string]));
        }
      }
    }
    // The tasks link reads APP_URL; CI sets it, so the digest pins it unset.
    const savedAppUrl = Deno.env.get("APP_URL");
    Deno.env.delete("APP_URL");
    globalThis.Date = FixedDate as DateConstructor;
    try {
      const outputs: Array<string> = [];
      for (let i = 1; i <= 3000; i++) {
        outputs.push(await run(i * 7919));
      }
      globalThis.Date = RealDate;
      assertEquals(await sha256(outputs.join("\n")), DIGEST);
    } finally {
      globalThis.Date = RealDate;
      if (savedAppUrl !== undefined) {
        Deno.env.set("APP_URL", savedAppUrl);
      }
    }
  },
);
