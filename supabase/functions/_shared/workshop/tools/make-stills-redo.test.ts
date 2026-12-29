import {
  assert,
  assertEquals,
  assertMatch,
  assertStrictEquals,
} from "jsr:@std/assert@1";
import { fakeDb, videoProject, scene } from "./test-fakes.ts";
import { z } from "npm:zod@3.25.76";
import { runStills } from "./make-stills.test-fixture.ts";

const redoUpdate = z.object({
  payload: z.object({ workshop_redo_scenes: z.array(z.string()).optional() }),
});

Deno.test(
  "when the first picture fails nothing else is generated without its anchor",
  async () => {
    let calls = 0;
    const done = await runStills(
      fakeDb({
        ...videoProject(),
        "marketing_video_scenes:select": [scene("s-1"), scene("s-2")],
      }),
      { item_id: "item-1", confirmed: true },
      {
        generateImage: async () => {
          calls += 1;
          return { error: "quota" };
        },
      },
    );
    assertStrictEquals(calls, 1);
    assertStrictEquals(done.created, 0);
    assertMatch(z.string().parse(done.message), /quota/);
  },
);

Deno.test(
  "redo drops the anchor and renders every scene again without blanking the old pictures",
  async () => {
    const db = fakeDb({
      ...videoProject({
        payload: {
          workshop_brief: { asked: true },

          workshop_look: {
            film: "cinematic, calm, female narrator",
            bible: "warm editorial look",
            anchor_url: "https://x/old.png",
          },
        },
      }),
      "marketing_video_scenes:select": [
        scene("s-1", { still_asset_id: "a" }),
        scene("s-2", { still_asset_id: "b" }),
      ],
      "rpc:attach_video_scene_asset": { id: "asset-1" },
    });
    const seen: Array<Array<string> | undefined> = [];
    const done = await runStills(
      db,
      { item_id: "item-1", confirmed: true, redo: true },
      {
        generateImage: async (_p: string, _f: string, refs?: Array<string>) => {
          seen.push(refs);
          return { image_url: `https://x/new-${seen.length}.png` };
        },
      },
    );
    assertStrictEquals(done.created, 2);
    assertEquals(seen[0], []);
    assertEquals(seen[1], ["https://x/new-1.png"]);
    assertStrictEquals(
      db.calls.some(
        (c) => c.table === "marketing_video_scenes" && c.op === "update",
      ),
      false,
    );
    const last = db.calls
      .filter((c) => c.table === "marketing_work_items" && c.op === "update")
      .map((c) => redoUpdate.parse(c.value).payload)
      .pop();
    assert(last);
    assertStrictEquals(last.workshop_redo_scenes, undefined);
  },
);

Deno.test(
  "a redo that stops early leaves the rest queued, and the next call picks them up",
  async () => {
    const scenes = Array.from({ length: 12 }, (_, i) =>
      scene(`s-${i + 1}`, { still_asset_id: `old-${i + 1}` }),
    );
    const db = fakeDb({
      ...videoProject({
        payload: {
          workshop_brief: { asked: true },

          workshop_look: {
            film: "cinematic, calm, female narrator",
            bible: "warm",
          },
        },
      }),
      "marketing_video_scenes:select": scenes,
      "rpc:attach_video_scene_asset": { id: "asset-1" },
    });
    let made = 0;
    const done = await runStills(
      db,
      { item_id: "item-1", confirmed: true, redo: true },
      {
        generateImage: async () => {
          made += 1;
          return { image_url: `https://x/new-${made}.png` };
        },
      },
    );
    assertStrictEquals(done.created, 10);
    assertStrictEquals(done.remaining, 2);
    const last = db.calls
      .filter((c) => c.table === "marketing_work_items" && c.op === "update")
      .map((c) => redoUpdate.parse(c.value).payload)
      .pop();
    assert(last);
    assertEquals(last.workshop_redo_scenes, ["s-11", "s-12"]);

    const next = fakeDb({
      ...videoProject({
        payload: {
          workshop_brief: { asked: true },

          workshop_look: {
            film: "cinematic, calm, female narrator",
            bible: "warm",
            anchor_url: "https://x/new-1.png",
          },
          workshop_redo_scenes: ["s-11", "s-12"],
        },
      }),
      "marketing_video_scenes:select": scenes,
      "rpc:attach_video_scene_asset": { id: "asset-1" },
    });
    const rest = await runStills(
      next,
      { item_id: "item-1", confirmed: true },
      { generateImage: async () => ({ image_url: "https://x/late.png" }) },
    );
    assertStrictEquals(rest.created, 2);
    assertStrictEquals(rest.remaining, 0);
  },
);
