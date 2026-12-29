import { assertStrictEquals } from "jsr:@std/assert@1";
import { fakeDb, videoProject, scene } from "./test-fakes.ts";
import { z } from "npm:zod@3.25.76";
import {
  runProduction,
  writtenPayloads,
} from "./produce-video.test-fixture.ts";

Deno.test(
  "the closing call to action Carmen gives is kept for the film's end card",
  async () => {
    const db = fakeDb({
      ...videoProject(),
      "marketing_video_scenes:select": [scene("s-1", { still_asset_id: "a" })],
      "rpc:produce_video": { status: "running", clips: 1 },
    });
    const started = await runProduction(
      db,
      { item_id: "item-1", confirmed: true, cta_text: "  מחכים לכם   בגפן " },
      { defaultEngine: async () => "mock" as const },
    );
    assertStrictEquals(started.success, true);
    const saved = writtenPayloads(db).find((payload) => payload?.cta_text);
    assertStrictEquals(saved?.cta_text, "מחכים לכם בגפן");
  },
);

Deno.test(
  "the chosen ending decides the closing card, and the narration voice is saved",
  async () => {
    const produce = async (ending: string, extra: Record<string, unknown>) => {
      const base = videoProject();
      Object.assign(base["marketing_work_items:select"].payload, {
        cta_text: "ישן",
        workshop_brief: { asked: true, answers: { סיום: ending } },
      });
      const db = fakeDb({
        ...base,
        "marketing_video_scenes:select": [
          scene("s-1", { still_asset_id: "a" }),
        ],
        "rpc:produce_video": { status: "running", clips: 1 },
      });
      await runProduction(
        db,
        { item_id: "item-1", confirmed: true, ...extra },
        { defaultEngine: async () => "mock" as const },
      );
      const saved = writtenPayloads(db).find((p) => p && "end_card" in p);
      return z
        .object({
          end_card: z.boolean(),
          cta_text: z.string().optional(),
          video: z.object({ voice_id: z.string().optional() }),
        })
        .parse(saved);
    };
    const none = await produce("בלי סגיר", { cta_text: "בואו" });
    assertStrictEquals(none.end_card, false);
    assertStrictEquals("cta_text" in none, false);
    const logo = await produce("לוגו בלבד", { cta_text: "בואו" });
    assertStrictEquals(logo.end_card, true);
    assertStrictEquals("cta_text" in logo, false);
    const cta = await produce("לוגו וקריאה לפעולה", {
      cta_text: "בואו",
      voice_id: "ZiofZHcEBTn5sRySe5h8",
    });
    assertStrictEquals(cta.cta_text, "בואו");
    assertStrictEquals(cta.video.voice_id, "ZiofZHcEBTn5sRySe5h8");
  },
);
