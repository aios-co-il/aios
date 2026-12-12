// Characterization of replaceTemplateVariables: 6,000 seeded templates and
// data (see template-variables-cases.test-fixture.ts), with the clock, the
// time zone and APP_URL pinned, hashed into one digest taken on the
// single-file template-variables.ts before it was split.
import { assertEquals } from "jsr:@std/assert@1";

import {
  data,
  NOWS,
  pick,
  rng,
  template,
} from "./template-variables-cases.test-fixture.ts";
import { replaceTemplateVariables } from "./template-variables.ts";

const DIGEST =
  "f7dc237636f6141c73b86a9f6c53055edc061352f1ee0c5231d85edf3e9c9f8e";

/** Runs `fn` with `new Date()` answering `at`. */
function at<T>(time: number, fn: () => T): T {
  const RealDate = Date;
  class FixedDate extends RealDate {
    constructor(...args: Array<unknown>) {
      if (args.length === 0) {
        super(time);
      } else {
        super(...(args as [string]));
      }
    }
  }
  globalThis.Date = FixedDate as DateConstructor;
  try {
    return fn();
  } finally {
    globalThis.Date = RealDate;
  }
}

function run(seed: number): string {
  const r = rng(seed);
  const tpl = template(r);
  const values = data(r);
  const slug = pick(r, [undefined, "", "acme"]);
  const time = pick(r, NOWS);
  const out = at(time, () => replaceTemplateVariables(tpl, values, slug));
  return JSON.stringify([tpl, out]);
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

Deno.test("replaceTemplateVariables keeps its output", async () => {
  const savedUrl = Deno.env.get("APP_URL");
  const savedTz = Deno.env.get("TZ");
  Deno.env.set("TZ", "UTC");
  try {
    const outputs: Array<string> = [];
    for (const appUrl of [undefined, "https://staging.aios.co.il"]) {
      if (appUrl) {
        Deno.env.set("APP_URL", appUrl);
      } else {
        Deno.env.delete("APP_URL");
      }
      for (let i = 1; i <= 3000; i++) {
        outputs.push(run(i * 7919));
      }
    }
    if (Deno.env.get("PRINT_CHARACTERIZATION")) {
      console.log(outputs.slice(0, 5).join("\n"));
    }
    assertEquals(await sha256(outputs.join("\n")), DIGEST);
  } finally {
    for (const [k, v] of [
      ["APP_URL", savedUrl],
      ["TZ", savedTz],
    ] as const) {
      if (v === undefined) {
        Deno.env.delete(k);
      } else {
        Deno.env.set(k, v);
      }
    }
  }
});
