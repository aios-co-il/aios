import { z } from "npm:zod@3.25.76";
import { toolInputObjectSchema } from "../tool-input-schemas.ts";

export const facebookCampaignMutationInputSchema = toolInputObjectSchema.pipe(
  z.object({
    client_id: z.string(),
    campaign_id: z.string(),
    status: z.string().optional(),
  }),
);
