import { assertEquals } from "jsr:@std/assert@1";
import type { CheckRow } from "../check-row.ts";
import { alertWhenAllProvidersDown } from "./all-providers-down.ts";

/** The quota row of one provider. */
function row(service: string, status: CheckRow["status"]): CheckRow {
  return { tenant_id: null, service, status, latency_ms: 1, detail: "" };
}

/** Whether the alert path was reached: it is the only thing that touches the database. */
async function alerts(
  rows: Array<CheckRow>,
  answer: string | null,
): Promise<boolean> {
  let reached = false;
  const db = {
    from: () => {
      reached = true;
      throw new Error("stop here");
    },
  } as never;
  const originalError = console.error;
  const realDate = globalThis.Date;
  console.error = () => {};
  globalThis.Date = class extends realDate {
    constructor() {
      super("2027-01-20T10:00:00Z");
    }
  } as DateConstructor;
  try {
    await alertWhenAllProvidersDown(db, rows, () => Promise.resolve(answer));
  } finally {
    console.error = originalError;
    globalThis.Date = realDate;
  }
  return reached;
}

Deno.test("alertWhenAllProvidersDown", async (t) => {
  const down = ["openai_quota", "google_quota", "anthropic_quota"].map(
    (service) => row(service, "down"),
  );

  await t.step("stays quiet while one provider works", async () => {
    const oneWorks = [row("openai_quota", "ok"), ...down.slice(1)];
    assertEquals(await alerts(oneWorks, null), false);
  });

  await t.step(
    "stays quiet when the internal chain still answers",
    async () => {
      assertEquals(await alerts(down, "ok"), false);
    },
  );

  await t.step("alerts when no provider answers", async () => {
    assertEquals(await alerts(down, null), true);
  });
});
