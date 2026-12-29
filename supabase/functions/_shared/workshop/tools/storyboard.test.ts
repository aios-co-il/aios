import {
  savedStoryboard,
  storyboardError,
  writtenStoryboard,
} from "./storyboard.test-fixture.ts";
import { z } from "npm:zod@3.25.76";
import {
  assertEquals,
  assertMatch,
  assertNotMatch,
  assertStrictEquals,
} from "jsr:@std/assert@1";
import { executeWorkshopTool } from "../../workshop-tools.ts";
import {
  executeApprovedWorkshopTool,
  fakeDb,
  videoProject,
  scene,
  bareProject,
} from "./test-fakes.ts";

Deno.test(
  "a storyboard is saved through the studio's RPC and refuses to overwrite without replace",
  async () => {
    const sceneInput = [
      {
        title: "פתיחה",
        visual_prompt: "wide office",
        voiceover_text: "בוקר טוב",
      },
      { visual_prompt: "close up on hands", duration_s: 4 },
    ];
    const guarded = fakeDb({
      ...videoProject(),
      "marketing_video_scenes:select": [scene("old-1")],
    });
    const refused = await executeApprovedWorkshopTool(
      guarded,
      "tenant-1",
      "workshop_storyboard",
      {
        item_id: "item-1",
        scenes: sceneInput,
      },
    ).then(storyboardError.parse);
    assertMatch(refused.error, /replace=true/);
    assertStrictEquals(
      guarded.calls.some((c) => c.table === "rpc:save_video_storyboard"),
      false,
    );

    const db = fakeDb({
      ...videoProject(),
      "marketing_video_scenes:select": [scene("old-1")],
    });
    const result = await executeApprovedWorkshopTool(
      db,
      "tenant-1",
      "workshop_storyboard",
      {
        item_id: "item-1",
        replace: true,
        scenes: sceneInput,
      },
    ).then(writtenStoryboard.extend({ total_s: z.number() }).parse);
    assertStrictEquals(result.scenes, 2);
    assertStrictEquals(result.total_s, 7);
    const rpc = savedStoryboard.parse(
      db.calls.find((c) => c.table === "rpc:save_video_storyboard")?.value,
    );
    assertStrictEquals(rpc.p_item_id, "item-1");
    assertStrictEquals(rpc.p_scenes.length, 2);
    assertMatch(rpc.p_scenes[0].id, /^[0-9a-f-]{36}$/);
    assertStrictEquals(rpc.p_scenes[1].title, "סצנה 2");
    assertStrictEquals(
      db.calls.some(
        (c) => c.op === "delete" && c.table === "marketing_video_scenes",
      ),
      true,
    );
  },
);

Deno.test(
  "a new storyboard starts a new film without the last film's kept design",
  async () => {
    // Staging, 2 Nov: a film of new pictures was produced as a camera move over them.
    const project = videoProject();
    const item = project["marketing_work_items:select"];
    const db = fakeDb({
      "marketing_work_items:select": {
        ...item,
        payload: {
          ...item.payload,
          video: { ...item.payload.video, keep_design: true },
        },
      },
    });
    await executeApprovedWorkshopTool(db, "tenant-1", "workshop_storyboard", {
      item_id: "item-1",
      scenes: [{ visual_prompt: "divers over a reef", duration_s: 4 }],
    });
    const videoUpdate = z.object({
      payload: z
        .object({
          video: z
            .object({
              keep_design: z.boolean().optional(),
              voice_id: z.string().optional(),
            })
            .optional(),
        })
        .optional(),
    });
    const saved = db.calls
      .filter((c) => c.table === "marketing_work_items" && c.op === "update")
      .map((c) => videoUpdate.parse(c.value).payload)
      .filter((payload) => payload?.video)
      .pop();
    assertStrictEquals(saved?.video?.keep_design, undefined);
    // The rest of the film's settings stay.
    assertStrictEquals(saved?.video?.voice_id, "d4eLZ8u5dfBCsjp4YPyz");
  },
);

Deno.test(
  "tapped briefing answers are saved to the project brief and not asked again",
  async () => {
    const db = fakeDb({
      ...bareProject(),
      "marketing_video_scenes:select": [scene("s-1")],
    });
    const result = await executeWorkshopTool(
      db,
      "tenant-1",
      "workshop_storyboard",
      { item_id: "item-1", scenes: [{ visual_prompt: "a woman" }] },
      async () => {},
      null,
      {
        userText:
          "קצב: מצחיק וקליל\nקול: דמות שמדברת למצלמה\nמוזיקה: אקוסטית חמה\nסיום: בלי סגיר",
      },
    ).then(
      z.object({
        needs_input: z.boolean(),
        missing: z.array(z.string()),
        say_to_user: z.string(),
      }).parse,
    );
    assertStrictEquals(result.needs_input, true);
    assertEquals(result.missing, ["style"]);
    assertNotMatch(result.say_to_user, /בחירה: קצב/);
    const saved = db.calls
      .filter((c) => c.table === "marketing_work_items" && c.op === "update")
      .map((c) => c.value)
      .pop();
    const { payload } = z
      .object({
        payload: z.object({
          workshop_brief: z.object({ answers: z.record(z.string()) }),
          workshop_look: z.object({ film: z.string() }),
        }),
      })
      .parse(saved);
    assertStrictEquals(payload.workshop_brief.answers.קצב, "מצחיק וקליל");
    assertMatch(payload.workshop_look.film, /מוזיקה: אקוסטית חמה/);
  },
);

Deno.test(
  "a filmed storyboard is replaced only when the user asks for a new story",
  async () => {
    const filmed = {
      ...videoProject(),
      "marketing_video_scenes:select": [
        scene("s-1", { still_asset_id: "a", clip_asset_id: "paid-clip" }),
      ],
    };
    const args = {
      item_id: "item-1",
      replace: true,
      scenes: [{ visual_prompt: "a bakery at dawn" }],
    };
    const refused = await executeApprovedWorkshopTool(
      fakeDb(filmed),
      "tenant-1",
      "workshop_storyboard",
      args,
      async () => {},
      null,
      { userText: "תחליפי את הקריינות לקול של נמרוד ותפיקי שוב" },
    ).then(storyboardError.parse);
    assertMatch(refused.error, /סיפור חדש/);
    const asked = await executeApprovedWorkshopTool(
      fakeDb(filmed),
      "tenant-1",
      "workshop_storyboard",
      args,
      async () => {},
      null,
      { userText: "תכתבי סטוריבורד חדש עם סוף אחר" },
    ).then(storyboardError.partial().parse);
    assertNotMatch(String(asked.error ?? ""), /סיפור חדש/);
  },
);
