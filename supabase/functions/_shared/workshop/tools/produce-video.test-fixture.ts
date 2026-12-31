import { z } from "npm:zod@3.25.76";
import {
  executeApprovedWorkshopTool,
  type fakeDb,
  type RunArgs,
} from "./test-fakes.ts";

const reply = z
  .object({
    success: z.boolean().optional(),
    needs_client: z.boolean().optional(),
    with_voice: z.boolean().optional(),
    started: z.boolean().optional(),
    error: z.string().optional(),
    missing: z.array(z.string()).optional(),
    say_to_user: z.string().optional(),
    kept_design_note: z.string().optional(),
    missing_stills: z.number().optional(),
    needs_budget: z.boolean().optional(),
    engine: z.string().optional(),
    estimated_usd: z.number().optional(),
    step_usd: z.number().optional(),
    clip_seconds: z.number().optional(),
    sound_design: z.boolean().optional(),
    with_sound_effects: z.boolean().optional(),
    already_running: z.boolean().optional(),
    artifact: z.object({ id: z.string() }).nullish(),
  })
  .passthrough();

/** Run a production request and retain all fields for the silent-turn check. */
export async function runProduction(
  db: ReturnType<typeof fakeDb>,
  args: RunArgs[3],
  deps?: RunArgs[6],
) {
  return reply.parse(
    await executeApprovedWorkshopTool(
      db,
      "tenant-1",
      "workshop_produce_video",
      args,
      undefined,
      null,
      deps,
    ),
  );
}

const projectWrite = z.object({
  payload: z
    .object({
      cta_text: z.string().nullish(),
      end_card: z.boolean().optional(),
      workshop_brief: z
        .object({ answers: z.record(z.string()).optional() })
        .optional(),
      video: z
        .object({
          voice_id: z.string().nullish(),
          sound_design: z.boolean().optional(),
          keep_design: z.boolean().optional(),
          title_style: z.string().optional(),
          title_size: z.string().optional(),
          font: z.string().optional(),
          end_card_style: z.string().optional(),
          scene_overlay: z.string().optional(),
          title_emphasis: z.string().optional(),
          end_card_background: z.string().optional(),
          end_card_glass: z.boolean().optional(),
        })
        .optional(),
    })
    .optional(),
});

/** The payloads written during a production, in write order. */
export function writtenPayloads(db: ReturnType<typeof fakeDb>) {
  return db.calls
    .filter((c) => c.table === "marketing_work_items" && c.op === "update")
    .map((c) => projectWrite.parse(c.value).payload);
}
