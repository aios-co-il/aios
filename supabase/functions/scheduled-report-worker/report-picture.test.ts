import { assertEquals } from "jsr:@std/assert@1";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { type PictureClock, reportPictureUrl } from "./report-picture.ts";

/** An admin client whose run reads answer `runs` in turn; records inserts and signs. */
function admin(runs: Array<Record<string, unknown>>) {
  const inserted: Array<unknown> = [];
  const signed: Array<string> = [];
  const query = {
    insert(row: unknown) {
      inserted.push(row);
      return {
        select: () => ({
          single: async () => ({ data: { id: "run-1" }, error: null }),
        }),
      };
    },
    select: () => ({
      eq: () => ({
        eq: () => ({
          single: async () => ({ data: runs.shift(), error: null }),
        }),
      }),
    }),
  };
  const client = {
    from: () => query,
    storage: {
      from: () => ({
        createSignedUrl: async (path: string) => {
          signed.push(path);
          return {
            data: { signedUrl: `https://sb.test/${path}?token=x` },
            error: null,
          };
        },
      }),
    },
  } as unknown as DbClient;
  return { client, inserted, signed };
}

/** A clock that moves 3s per sleep, with `budget` ms left. */
function clock(budget: number): PictureClock {
  let now = 0;
  return {
    deadline: budget,
    now: () => now,
    sleep: async (ms) => {
      now += ms;
    },
  };
}

Deno.test(
  "queues a report_shot and signs its picture once it completes",
  async () => {
    const a = admin([
      { status: "running", output: {} },
      { status: "completed", output: { image_path: "t1/run-1.jpg" } },
    ]);

    const url = await reportPictureUrl(
      a.client,
      clock(60_000),
      "t1",
      "https://aios.co.il/shared/table/tok",
    );

    assertEquals(url, "https://sb.test/t1/run-1.jpg?token=x");
    assertEquals(a.inserted, [
      {
        tenant_id: "t1",
        kind: "report_shot",
        status: "queued",
        input: { share_url: "https://aios.co.il/shared/table/tok" },
      },
    ]);
  },
);

Deno.test(
  "no picture when the run fails, stores outside the tenant, or the time runs out",
  async () => {
    for (const runs of [
      [{ status: "failed", output: null, error: "x" }],
      [{ status: "completed", output: { image_path: "t2/run-1.jpg" } }],
      Array.from({ length: 30 }, () => ({ status: "running", output: {} })),
    ]) {
      const a = admin(runs);

      const url = await reportPictureUrl(
        a.client,
        clock(9000),
        "t1",
        "https://aios.co.il/shared/table/tok",
      );

      assertEquals(url, null);
      assertEquals(a.signed, []);
    }
  },
);

Deno.test("queues nothing once the invocation's budget is spent", async () => {
  const a = admin([]);

  const url = await reportPictureUrl(
    a.client,
    clock(0),
    "t1",
    "https://aios.co.il/shared/table/tok",
  );

  assertEquals(url, null);
  assertEquals(a.inserted, []);
});
