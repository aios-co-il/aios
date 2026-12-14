import { z } from "npm:zod@3.25.76";
import {
  toolInputObjectSchema,
  optionalToolTextSchema,
} from "../tool-input-schemas.ts";

export const facebookCampaignMutationInputSchema = toolInputObjectSchema.pipe(
  z.object({
    client_id: optionalToolTextSchema,
    status: optionalToolTextSchema,
  }),
);
