// Characterization of background-summary.ts, pinned on write-summary.ts before
// the split: seeded inputs, write outcomes and failure-mark answers run through
// writeSummaryInBackground and recordSummaryFailure, and every call, log line
// and result is hashed into one digest.
import { assertEquals } from "jsr:@std/assert@1";

import { pick, rng } from "../_shared/testing/seeded.ts";
import * as summary from "./background-summary.ts";
import type { WriteSummaryInput, WrittenSummary } from "./write-summary.ts";

const RUNS = 400;
const DIGEST =
  "79318775391c05c090c5416e819afb1d6d715822ef0d5fa1779edd5519b1ff3e";

type Admin = Parameters<typeof summary.recordSummaryFailure>[0];

async function sha(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** A zoom_recordings client that logs each builder call. */
function admin(r: () => number, log: Array<unknown>): Admin {
  const outcome = pick(r, ["ok", "ok", "error", "throw"]);
  const query = {
    update: (row: unknown) => (log.push(["update", row]), query),
    eq: (col: string, value: unknown) => {
      log.push(["eq", col, value]);
      return query;
    },
    then: (resolve: (v: unknown) => void, reject: (e: unknown) => void) => {
      if (outcome === "throw") {
        reject(new Error("socket closed"));
        return;
      }
      resolve({ error: outcome === "error" ? { message: "denied" } : null });
    },
  };
  return {
    from: (table: string) => (log.push(["from", table]), query),
  } as unknown as Admin;
}

function input(r: () => number, seed: number): WriteSummaryInput {
  return {
    openaiKey: "k",
    tenantId: "tenant-" + (seed % 3),
    userId: "user",
    recordingId: pick(r, [null, "rec-" + seed]),
    transcript: "t",
    recordingInfo: "",
    focusPrompt: "",
    targetType: pick(r, ["client", "lead", "campaigner", "agency"] as const),
    targetId: "target",
    targetName: "name",
    targetAgencyId: null,
  };
}

async function trace(seed: number): Promise<string> {
  const r = rng(seed * 3571 + 17);
  const log: Array<unknown> = [];
  const args = input(r, seed);
  const failure = pick(r, [null, new Error("model down"), "plain string"]);
  const adminThrows = r() < 0.15;
  const work = summary.writeSummaryInBackground(args, {
    write: (given) => {
      log.push(["write", given === args]);
      return failure === null
        ? Promise.resolve({} as WrittenSummary)
        : Promise.reject(failure);
    },
    admin: () => {
      if (adminThrows) {
        throw new Error("no client");
      }
      return admin(r, log);
    },
    waitUntil: (p) => log.push(["waitUntil", p instanceof Promise]),
  });
  log.push(["returned", await work]);
  await summary
    .recordSummaryFailure(
      admin(r, log),
      args,
      "direct",
      new Date(Date.UTC(2026, 11, 1 + (seed % 28))),
    )
    .catch((e: Error) => log.push(["threw", e.message]));
  return JSON.stringify(log);
}

/** A Date whose "now" is fixed, so the failure stamp is the same every run. */
class FixedDate extends Date {
  constructor(...args: Array<number | string | Date>) {
    if (args.length === 0) {
      super(Date.UTC(2026, 11, 13, 9, 30));
    } else {
      super(...(args as [number]));
    }
  }
}

Deno.test("write-summary background keeps its behaviour", async () => {
  const saved = [console.log, console.error];
  const realDate = globalThis.Date;
  globalThis.Date = FixedDate as DateConstructor;
  const traces: Array<string> = [];
  try {
    for (let i = 0; i < RUNS; i++) {
      const lines: Array<unknown> = [];
      console.log = console.error = (...a: Array<unknown>) => lines.push(a);
      const result = await trace(i);
      traces.push(await sha(result + JSON.stringify(lines)));
    }
  } finally {
    [console.log, console.error] = saved;
    globalThis.Date = realDate;
  }
  assertEquals(await sha(traces.join("\n")), DIGEST);
});
