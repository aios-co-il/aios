import { z } from "npm:zod@3.25.76";
import {
  executeApprovedWorkshopTool,
  fakeDb,
  type RunArgs,
} from "./test-fakes.ts";

const reply = z
  .object({
    created: z.number().optional(),
    remaining: z.number().optional(),
    scenes: z.number().optional(),
    needs_input: z.boolean().optional(),
    needs_budget: z.boolean().optional(),
    missing: z.array(z.string()).optional(),
    already_running: z.boolean().optional(),
    used_references: z.number().optional(),
    own_reference_scenes: z.number().optional(),
    anchored: z.boolean().optional(),
    error: z.unknown(),
  })
  .passthrough();

/** Keep all fields for assertions on the complete tool response. */
export async function runStills(
  db: ReturnType<typeof fakeDb>,
  args: RunArgs[3],
  deps: RunArgs[6],
) {
  return reply.parse(
    await executeApprovedWorkshopTool(
      db,
      "tenant-1",
      "workshop_make_stills",
      args,
      undefined,
      null,
      deps,
    ),
  );
}

export const savedLook = z.object({
  payload: z.object({
    workshop_look: z.object({
      anchor_url: z.string().nullish(),
      references: z.array(z.string()).optional(),
      bible: z.string().optional(),
      engine: z.string().optional(),
    }),
  }),
});
