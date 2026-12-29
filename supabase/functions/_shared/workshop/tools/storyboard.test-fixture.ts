import { z } from "npm:zod@3.25.76";

export const storyboardError = z.object({ error: z.string() });

export const savedStoryboard = z.object({
  p_item_id: z.string(),
  p_scenes: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      reference_url: z.string().optional(),
    }),
  ),
});

export const writtenStoryboard = z.object({
  success: z.boolean(),
  needs_input: z.undefined(),
  scenes: z.number(),
});

export const briefUpdate = z.object({
  payload: z
    .object({
      workshop_brief: z
        .object({
          asked: z.boolean().optional(),
          answers: z.record(z.string()).optional(),
        })
        .passthrough(),
      workshop_look: z
        .object({ references: z.array(z.string()).optional() })
        .passthrough()
        .optional(),
    })
    .passthrough(),
});
