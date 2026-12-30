import {
  assertEquals,
  assertMatch,
  assertStrictEquals,
} from "jsr:@std/assert@1";
import { executeWorkshopTool } from "../../workshop-tools.ts";
import { fakeDb, videoProject, scene } from "./test-fakes.ts";
import { z } from "npm:zod@3.25.76";
import {
  runProduction,
  writtenPayloads,
} from "./produce-video.test-fixture.ts";

Deno.test(
  "a trailer brief reaches the music prompt and turns on the render's sound design",
  async () => {
    const run = async (film: string, args: Record<string, unknown> = {}) => {
      const db = fakeDb({
        ...videoProject({
          payload: {
            format: "9:16",
            project_type: "video",
            video: { voice_id: "d4eLZ8u5dfBCsjp4YPyz" },
            workshop_brief: { asked: true },
            workshop_look: { film, bible: "warm editorial look" },
          },
        }),
        "marketing_video_scenes:select": [
          scene("s-1", { still_asset_id: "a" }),
        ],
        "rpc:produce_video": { status: "running", clips: 1 },
      });
      const result = await runProduction(
        db,
        { item_id: "item-1", confirmed: true, ...args },
        { defaultEngine: async () => "elevenlabs" as const },
      );
      const rpc = z
        .object({
          p_options: z.object({
            music_prompt: z.string(),
            estimate: z.object({
              sound_effects: z.object({ usd: z.number() }),
            }),
          }),
        })
        .parse(db.calls.find((c) => c.table === "rpc:produce_video")?.value);
      const payload = z
        .object({
          cta_text: z.string().nullish(),
          video: z.object({ sound_design: z.boolean() }),
        })
        .parse(
          writtenPayloads(db)
            .filter((saved) => saved?.video)
            .pop(),
        );
      return { result, rpc, saved: payload.video, payload };
    };
    const waitlist =
      "הירשמו לרשימת ההמתנה — 1000 הנרשמים הראשונים יקבלו את חבילת הבסיס בחינם לכל החיים!";
    const trailer = await run(
      "סגנון: כרמן מציגה את המערכת. מוזיקה: מוזיקת טריילר אקשן, לא מוגזם.",
      { cta_text: waitlist },
    );
    // The whole sentence reaches the end card, which wraps it into lines.
    assertStrictEquals(trailer.payload.cta_text, waitlist);
    assertMatch(
      trailer.rpc.p_options.music_prompt,
      /^Restrained cinematic trailer/,
    );
    assertStrictEquals(trailer.saved.sound_design, true);
    assertStrictEquals(trailer.result.sound_design, true);
    // The effects are made in this production's render, so its quote includes them.
    assertStrictEquals(trailer.rpc.p_options.estimate.sound_effects.usd, 0.09);

    const calm = await run("קצב: רגוע ורגשי. מוזיקה: אקוסטית חמה.");
    assertMatch(calm.rpc.p_options.music_prompt, /warm acoustic/);
    assertStrictEquals(calm.saved.sound_design, false);
    assertStrictEquals(calm.result.sound_design, undefined);
    assertStrictEquals(calm.rpc.p_options.estimate.sound_effects.usd, 0);

    const asked = await run("קצב: רגוע", { sound_design: true });
    assertStrictEquals(asked.saved.sound_design, true);
  },
);

Deno.test("narration waits for a voice the user heard and chose", async () => {
  const samples: Array<string> = [];
  const db = fakeDb({
    "marketing_work_items:select": {
      ...videoProject()["marketing_work_items:select"],
      payload: {
        format: "9:16",
        project_type: "video",
        workshop_brief: { asked: true },

        workshop_look: { film: "calm", bible: "warm" },
      },
    },
    "marketing_video_scenes:select": [
      scene("s-1", { still_asset_id: "a", voiceover_text: "שלום" }),
    ],
  });
  const asked = await runProduction(
    db,
    { item_id: "item-1" },
    {
      voiceSample: async (id: string) => {
        samples.push(id);
        return { path: `tenant-1/voices/${id}.mp3` };
      },
    },
  );
  assertEquals(asked.missing, ["voice"]);
  assertMatch(z.string().parse(asked.say_to_user), /\[\[בחירה: קריינית \| יעל/);
  assertStrictEquals(samples.length, 8);

  const chosenDb = fakeDb(videoProject());
  const chosen = z
    .object({ voice_id: z.string() })
    .parse(
      await executeWorkshopTool(
        chosenDb,
        "tenant-1",
        "workshop_choose_voice",
        { item_id: "item-1", voice: "נמרוד" },
        async () => {},
      ),
    );
  assertStrictEquals(chosen.voice_id, "ZiofZHcEBTn5sRySe5h8");
  const saved = z
    .object({
      video: z.object({ voice_id: z.string() }),
      workshop_brief: z.object({ answers: z.record(z.string()) }),
    })
    .parse(writtenPayloads(chosenDb).pop());
  assertStrictEquals(saved.video.voice_id, "ZiofZHcEBTn5sRySe5h8");
  assertStrictEquals(saved.workshop_brief.answers["קול קריינות"], "נמרוד");
});

Deno.test(
  "a film cut from the user's own videos goes to production without generated pictures",
  async () => {
    const ownClips = [
      scene("s-1", { clip_asset_id: "own-video-1", status: "clip_ready" }),
      scene("s-2", { still_asset_id: "own-photo" }),
    ];
    const produced = await runProduction(
      fakeDb({
        ...videoProject(),
        "marketing_video_scenes:select": ownClips,
      }),
      { item_id: "item-1" },
    );
    assertStrictEquals(produced.missing_stills, undefined);

    const stills = z
      .object({ created: z.number(), remaining: z.number() })
      .parse(
        await executeWorkshopTool(
          fakeDb({
            ...videoProject(),
            "marketing_video_scenes:select": ownClips,
          }),
          "tenant-1",
          "workshop_make_stills",
          { item_id: "item-1" },
          undefined,
          undefined,
          { generateImage: async () => ({ image_url: "https://x/p.png" }) },
        ),
      );
    assertStrictEquals(stills.created, 0);
    assertStrictEquals(stills.remaining, 0);
  },
);

Deno.test(
  "a film cut from the user's own videos is quoted for the narration and music it gets",
  async () => {
    // Nothing is animated, but produce_video narrates the whole script and makes a music bed.
    const line = "א".repeat(500);
    const asked = await runProduction(
      fakeDb({
        ...videoProject(),
        "marketing_video_scenes:select": [
          scene("s-1", { clip_asset_id: "own-1", voiceover_text: line }),
          scene("s-2", { clip_asset_id: "own-2", voiceover_text: line }),
        ],
      }),
      { item_id: "item-1", sound_design: false },
      { defaultEngine: async () => "elevenlabs" as const },
    );
    assertStrictEquals(asked.needs_budget, true);
    // 1000 Hebrew characters at $0.12 per 1000 (ElevenLabs does not bill the nikud it is sent),
    // and a bed for 6 s planned (15.4 s with headroom) at $0.50 a minute.
    assertStrictEquals(asked.estimated_usd, 0.25);
  },
);

Deno.test(
  "a narration that reads the script in the film's voice and its music bed are not quoted again",
  async () => {
    const line = "א".repeat(500);
    const produce = async (args: Record<string, unknown> = {}) => {
      const db = fakeDb({
        ...videoProject(),
        "marketing_video_scenes:select": [
          scene("s-1", { clip_asset_id: "own-1", voiceover_text: line }),
          scene("s-2", { still_asset_id: "still-2", voiceover_text: line }),
        ],
        "rpc:video_narration_ready": true,
        "marketing_assets:select": [
          { id: "m-1", type: "music", url: "item-1/music/bed.mp3" },
        ],
        "rpc:produce_video": { status: "working", clips: 1 },
      });
      await runProduction(
        db,
        { item_id: "item-1", confirmed: true, sound_design: false, ...args },
        { defaultEngine: async () => "elevenlabs" as const },
      );
      const cost = z.object({ usd: z.number() });
      return z
        .object({
          p_options: z.object({
            estimate: z.object({ clips: cost, voice: cost, music: cost }),
          }),
        })
        .parse(db.calls.find((c) => c.table === "rpc:produce_video")?.value)
        .p_options.estimate;
    };
    const again = await produce();
    // Scene 2's 3 s become a 4 s ElevenLabs clip at $0.15 a second.
    assertStrictEquals(again.clips.usd, 0.6);
    assertStrictEquals(again.voice.usd, 0);
    assertStrictEquals(again.music.usd, 0);
    // A new voice narrates the whole script again (1000 characters; the nikud is not billed).
    const tamar = await produce({ voice_id: "p7J75VowGmxi3K0it9lN" });
    assertStrictEquals(tamar.voice.usd, 0.12);
  },
);
