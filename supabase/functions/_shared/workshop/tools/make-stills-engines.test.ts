import {
  assert,
  assertEquals,
  assertMatch,
  assertNotMatch,
  assertNotStrictEquals,
  assertStrictEquals,
} from "jsr:@std/assert@1";
import {
  fakeDb,
  videoProject,
  scene,
  bareProject,
  silentFilm,
} from "./test-fakes.ts";
import { afterReading } from "./test-briefing.ts";
import { z } from "npm:zod@3.25.76";
import { runStills, savedLook } from "./make-stills.test-fixture.ts";

Deno.test(
  "a proposed style counts only once the user approved it, then it is remembered",
  async () => {
    const proposal = {
      item_id: "item-1",
      style_bible: "flat vector, teal",
      film_brief: "איור מונפש, קליל, קריינית, מוזיקה אקוסטית, סגיר עם לוגו",
    };
    const { reading, result: unapproved } = await afterReading(
      { ...bareProject(), "marketing_video_scenes:select": [scene("s-1")] },
      "workshop_make_stills",
      proposal,
      { generateImage: async () => ({ image_url: "https://x/1.png" }) },
    );
    // Carmen reads the request first; nothing reaches the user yet.
    assertStrictEquals(reading.reading, true);
    assertStrictEquals(reading.say_to_user, "");
    // Carmen's own style and film brief do not skip the user's questions the first time.
    assertStrictEquals(unapproved.needs_input, true);
    assertEquals(unapproved.missing, ["style", "film"]);
    assertMatch(unapproved.say_to_user, /\[\[בחירה: קצב/);

    // Once the questions were shown, her proposal counts when the user approves it.
    const asked = bareProject();
    Object.assign(asked["marketing_work_items:select"].payload, {
      workshop_brief: { asked: true },
    });
    const db = fakeDb({
      ...asked,
      "marketing_video_scenes:select": [scene("s-1")],
    });
    const approved = await runStills(
      db,
      { ...proposal, style_approved: true },
      { generateImage: async () => ({ image_url: "https://x/1.png" }) },
    );
    assertStrictEquals(approved.needs_budget, true);
    const saved = db.calls.filter(
      (c) => c.table === "marketing_work_items" && c.op === "update",
    );
    assertStrictEquals(
      savedLook.parse(saved[0].value).payload.workshop_look.bible,
      "flat vector, teal",
    );
  },
);

Deno.test(
  "with several image engines connected nobody is asked; a named engine is saved and forwarded",
  async () => {
    const connected = ["google", "elevenlabs", "higgsfield"] as const;
    const seenEngines: Array<string | undefined> = [];
    const deps = {
      imageEngines: async () => [...connected],
      generateImage: async (
        _p: string,
        _f: string,
        _r?: Array<string>,
        engine?: string,
      ) => {
        seenEngines.push(engine);
        return { image_url: "https://x/1.png" };
      },
    };
    const script = {
      ...videoProject(),
      "marketing_video_scenes:select": [scene("s-1")],
      "rpc:attach_video_scene_asset": { id: "asset-1" },
    };
    const asked = await runStills(fakeDb(script), { item_id: "item-1" }, deps);
    assertStrictEquals(asked.needs_input, undefined);
    assertNotStrictEquals(asked.missing?.[0], "engine");

    // An engine that is not connected is ignored with a note, never an error to retry on.
    for (const engine of ["openai", "openrouter", "dall-e-9"]) {
      const unknown = await runStills(
        fakeDb(script),
        { item_id: "item-1", engine },
        deps,
      );
      assertStrictEquals(unknown.error, undefined, engine);
      assertStrictEquals(unknown.needs_budget, true, engine);
      assertMatch(
        z.string().parse(unknown.engine_note),
        /לא מחובר, אז השרת בחר מנוע מחובר/,
      );
      assertNotMatch(JSON.stringify(unknown), /רצה שוב|בלי לציין מנוע/);
    }

    const db = fakeDb(script);
    await runStills(
      db,
      { item_id: "item-1", engine: "higgsfield", confirmed: true },
      deps,
    );
    assertEquals(seenEngines, ["higgsfield"]);
    const look = db.calls
      .filter((c) => c.table === "marketing_work_items" && c.op === "update")
      .map((c) => savedLook.parse(c.value).payload.workshop_look)
      .pop();
    assertStrictEquals(look?.engine, "higgsfield");

    const remembered = fakeDb({
      ...videoProject({
        payload: {
          format: "9:16",
          workshop_brief: { asked: true },

          workshop_look: {
            film: "cinematic, calm, female narrator",
            bible: "x",
            engine: "google",
          },
        },
      }),
      "marketing_video_scenes:select": [scene("s-1")],
    });
    const again = await runStills(remembered, { item_id: "item-1" }, deps);
    assertStrictEquals(again.needs_budget, true);
  },
);

Deno.test("a single connected engine is used without asking", async () => {
  const seen: Array<string | undefined> = [];
  await runStills(
    fakeDb({
      ...videoProject(),
      "marketing_video_scenes:select": [scene("s-1")],
      "rpc:attach_video_scene_asset": { id: "asset-1" },
    }),
    { item_id: "item-1", confirmed: true },
    {
      imageEngines: async () => ["elevenlabs"],
      generateImage: async (_p, _f, _r, engine) => {
        seen.push(engine);
        return { image_url: "https://x/1.png" };
      },
    },
  );
  assertEquals(seen, ["elevenlabs"]);
});

Deno.test(
  "the whole-film budget asked with the stills covers an OpenRouter fallback",
  async () => {
    /** Read the budget fields used in the price comparison. */
    async function ask(openrouter: boolean) {
      const offer = await runStills(
        fakeDb({
          ...videoProject(),
          "marketing_video_scenes:select": silentFilm(),
        }),
        { item_id: "item-1" },
        {
          generateImage: async () => ({ image_url: "https://x/1.png" }),
          defaultEngine: async () => "higgsfield" as const,
          videoConnections: async () => ({ openrouter }),
        },
      );
      return z
        .object({
          needs_budget: z.boolean(),
          step_usd: z.number(),
          proposed_budget_usd: z.number(),
        })
        .parse(offer);
    }

    const alone = await ask(false);
    const covered = await ask(true);
    assertStrictEquals(covered.needs_budget, true);
    // Film $4.28 on OpenRouter instead of $2.04 on Higgsfield (clips and the $0.24 music bed,
    // priced for 29.2 s), plus the stills, with 20% room.
    assertStrictEquals(
      covered.proposed_budget_usd,
      Math.ceil((alone.step_usd + 4.28) * 1.2),
    );
    assert(covered.proposed_budget_usd > alone.proposed_budget_usd);
  },
);
