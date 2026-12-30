import { assert, assertStrictEquals } from "jsr:@std/assert@1";
import { fakeDb, videoProject, scene } from "./test-fakes.ts";
import { z } from "npm:zod@3.25.76";
import { runProduction } from "./produce-video.test-fixture.ts";

Deno.test(
  "a production that fails at once leaves no spinning film page",
  async () => {
    const db = fakeDb({
      ...videoProject(),
      "marketing_video_scenes:select": [scene("s-1", { still_asset_id: "a" })],
      "rpc:produce_video": { status: "failed", error: "narration missing" },
    });
    const failed = await runProduction(
      db,
      { item_id: "item-1", confirmed: true },
      { defaultEngine: async () => "mock" as const },
    );
    assertStrictEquals(failed.success, false);
    assertStrictEquals(failed.error, "narration missing");
    assertStrictEquals(
      db.calls.some(
        (c) =>
          c.table === "workshop_artifacts" &&
          c.op === "insert" &&
          z.object({ kind: z.literal("film") }).safeParse(c.value).success,
      ),
      false,
    );
  },
);

/** fakeDb whose work item keeps the payload last written to it, as the database would. */
function savingDb(script: Record<string, unknown>) {
  const db = fakeDb(script);
  const from = db.from;
  db.from = (table: string) => {
    const builder = from(table);
    if (table !== "marketing_work_items") {
      return builder;
    }
    const update = builder.update;
    assert(typeof update === "function");
    builder.update = (value: unknown) => {
      if (
        value &&
        typeof value === "object" &&
        "payload" in value &&
        value.payload
      ) {
        script["marketing_work_items:select"] = {
          ...z.record(z.unknown()).parse(script["marketing_work_items:select"]),
          payload: value.payload,
        };
      }
      return update(value);
    };
    return builder;
  };
  return db;
}

Deno.test(
  "a production that never started gives its quote back to the budget",
  async () => {
    const produce = async (answer: Record<string, unknown>) => {
      const script: Record<string, unknown> = {
        ...videoProject(),
        "marketing_video_scenes:select": [
          scene("s-1", { still_asset_id: "a" }),
        ],
        ...answer,
      };
      const item = z.object({ payload: z.record(z.unknown()) }).passthrough();
      const current = item.parse(script["marketing_work_items:select"]);
      script["marketing_work_items:select"] = current;
      current.payload.workshop_budget = {
        cap_usd: 20,
        spent_usd: 1,
        unit_usd: {},
      };
      await runProduction(
        savingDb(script),
        { item_id: "item-1" },
        { defaultEngine: async () => "elevenlabs" as const },
      );
      const saved = item.parse(script["marketing_work_items:select"]);
      return z
        .object({ spent_usd: z.number() })
        .parse(saved.payload.workshop_budget);
    };
    for (const answer of [
      { "rpc:produce_video:error": "stage missing" },
      {
        "rpc:produce_video": {
          status: "failed",
          error: "no clips to assemble",
        },
      },
      // Another production already runs: this call queued nothing.
      {
        "rpc:produce_video": {
          status: "running",
          clips: 0,
          voices: 0,
          music: 0,
        },
      },
    ]) {
      const budget = await produce(answer);
      assertStrictEquals(budget.spent_usd, 1, JSON.stringify(answer));
    }
    // A production that started keeps its quote on the budget.
    const started = await produce({
      "rpc:produce_video": { status: "working", clips: 1 },
    });
    assert(started.spent_usd > 1);
  },
);
