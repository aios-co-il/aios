import {
  assert,
  assertEquals,
  assertMatch,
  assertStrictEquals,
} from "jsr:@std/assert@1";
import { fakeDb, videoProject, scene } from "./test-fakes.ts";
import { z } from "npm:zod@3.25.76";
import { runStills, savedLook } from "./make-stills.test-fixture.ts";

const attachment = z.object({ p_scene_id: z.string(), p_kind: z.string() });
const page = z.object({ kind: z.string(), ref_id: z.string() });
const pendingPage = z.object({
  kind: z.string(),
  meta: z.object({ scene_id: z.string() }),
});
const failedPage = z.object({
  status: z.literal("failed"),
  meta: z.object({ text: z.literal("quota") }),
});

Deno.test(
  "stills ask first, then each scene gets its picture attached",
  async () => {
    const script = {
      ...videoProject(),
      "marketing_video_scenes:select": [
        scene("s-1"),
        scene("s-2", { still_asset_id: "has" }),
        scene("s-3"),
      ],
    };
    let generated = 0;
    const deps = {
      generateImage: async () => {
        generated += 1;
        return { image_url: `https://x/${generated}.png` };
      },
    };
    const asked = await runStills(fakeDb(script), { item_id: "item-1" }, deps);
    assertStrictEquals(asked.needs_budget, true);
    assertStrictEquals(asked.scenes, 2);
    assertStrictEquals(generated, 0);

    const db = fakeDb({
      ...script,
      "rpc:attach_video_scene_asset": { id: "asset-1" },
    });
    const done = await runStills(
      db,
      { item_id: "item-1", confirmed: true },
      deps,
    );
    assertStrictEquals(done.created, 2);
    assertStrictEquals(done.remaining, 0);
    const attached = db.calls.filter(
      (c) => c.table === "rpc:attach_video_scene_asset",
    );
    assertEquals(
      attached.map((c) => attachment.parse(c.value).p_scene_id),
      ["s-1", "s-3"],
    );
    assertStrictEquals(attachment.parse(attached[0].value).p_kind, "still");
    assertMatch(z.string().parse(done.message), /מופיעות בלוח/);
    // Semi-automatic: the last picture asks the user to approve the pictures (stills-approval.ts).
    assertMatch(z.string().parse(done.message), /אישור התמונות/);
    assertMatch(z.string().parse(done.say_to_user), /התמונות מאושרות/);
    const pages = db.calls.filter(
      (c) =>
        c.table === "workshop_artifacts" &&
        c.op === "insert" &&
        !Array.isArray(c.value),
    );
    assertStrictEquals(pages.length, 2);
    assertStrictEquals(page.parse(pages[0].value).kind, "scene_still");
    assertStrictEquals(page.parse(pages[0].value).ref_id, "asset-1");
  },
);

Deno.test(
  "a scene picture already mirrored by the database trigger is not added twice",
  async () => {
    const db = fakeDb({
      ...videoProject(),
      "marketing_video_scenes:select": [scene("s-1")],
      "rpc:attach_video_scene_asset": { id: "asset-1" },
      "workshop_artifacts:select": { id: "page-1" },
    });
    await runStills(
      db,
      { item_id: "item-1", confirmed: true },
      { generateImage: async () => ({ image_url: "https://x/1.png" }) },
    );
    assertStrictEquals(
      db.calls.some(
        (c) =>
          c.table === "workshop_artifacts" &&
          c.op === "insert" &&
          !Array.isArray(c.value),
      ),
      false,
    );
  },
);

Deno.test(
  "a second stills request while pictures are being made does not pay twice",
  async () => {
    let made = 0;
    const result = await runStills(
      fakeDb({
        ...videoProject(),
        "marketing_video_scenes:select": [scene("s-1")],
        "workshop_artifacts:select": [{ id: "pending-1" }],
      }),
      { item_id: "item-1", confirmed: true },
      {
        generateImage: async () => {
          made += 1;
          return { image_url: "https://x/1.png" };
        },
      },
    );
    assertStrictEquals(result.already_running, true);
    assertStrictEquals(made, 0);
  },
);

Deno.test(
  "a scene picture that fails turns its pending page into an error card",
  async () => {
    const db = fakeDb({
      ...videoProject(),
      "marketing_video_scenes:select": [scene("s-1")],
    });
    await runStills(
      db,
      { item_id: "item-1", confirmed: true },
      { generateImage: async () => ({ error: "quota" }) },
    );
    const pending = db.calls.find(
      (c) =>
        c.table === "workshop_artifacts" &&
        c.op === "insert" &&
        Array.isArray(c.value),
    );
    const row = z.array(pendingPage).parse(pending?.value)[0];
    assertStrictEquals(row.kind, "scene_still");
    assertStrictEquals(row.meta.scene_id, "s-1");
    const failedUpdate = db.calls.find(
      (c) =>
        c.table === "workshop_artifacts" &&
        c.op === "update" &&
        failedPage.safeParse(c.value).success,
    );
    assert(failedUpdate);
  },
);

Deno.test(
  "a redo of the pictures keeps the user's own video scenes",
  async () => {
    const generatedFor: Array<string> = [];
    const db = fakeDb({
      ...videoProject(),
      "marketing_video_scenes:select": [
        scene("own", { clip_asset_id: "user-clip", status: "clip_ready" }),
        scene("made", { still_asset_id: "old-still" }),
      ],
      "rpc:attach_video_scene_asset": { id: "asset-new" },
    });
    await runStills(
      db,
      { item_id: "item-1", confirmed: true, redo: true },
      {
        generateImage: async (prompt: string) => {
          generatedFor.push(prompt);
          return { image_url: "https://x/new.png" };
        },
      },
    );
    assertStrictEquals(generatedFor.length, 1);
    const attached = db.calls.filter(
      (c) => c.table === "rpc:attach_video_scene_asset",
    );
    assertEquals(
      attached.map((c) => attachment.parse(c.value).p_scene_id),
      ["made"],
    );
  },
);

Deno.test(
  "an image attached in the message is a reference picture the stills are made from",
  async () => {
    const db = fakeDb({
      ...videoProject({
        payload: {
          format: "9:16",
          project_type: "video",
          workshop_look: { film: "קצב: רגוע" },
          workshop_brief: { asked: true },
        },
      }),
      "marketing_video_scenes:select": [scene("s-1")],
    });
    const result = await runStills(
      db,
      { item_id: "item-1" },
      {
        turnId: "turn-1",
        userText:
          "תמשיכי לפי זה\n\n📎 קבצים מצורפים (1):\n- תמונה: ad.png → https://files.example.com/ad.png",
        generateImage: async () => ({ image_url: "https://x/1.png" }),
      },
    );
    assertStrictEquals(result.needs_input, undefined);
    const saved = savedLook.parse(
      db.calls.find(
        (c) => c.table === "marketing_work_items" && c.op === "update",
      )?.value,
    );
    assertEquals(saved.payload.workshop_look?.references, [
      "https://files.example.com/ad.png",
    ]);
  },
);
