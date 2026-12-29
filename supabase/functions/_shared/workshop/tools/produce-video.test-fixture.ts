import { z } from "npm:zod@3.25.76";
import {
  executeApprovedWorkshopTool,
  type fakeDb,
  type RunArgs,
} from "./test-fakes.ts";

const reply = z
  .object({
    success: z.boolean().optional(),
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

/** The payloads written during a production, in write order. */
export function writtenPayloads(db: ReturnType<typeof fakeDb>) {
  return db.calls
    .filter((c) => c.table === "marketing_work_items" && c.op === "update")
    .map(
      (c) =>
        z.object({ payload: z.record(z.unknown()).optional() }).parse(c.value)
          .payload,
    );
}
