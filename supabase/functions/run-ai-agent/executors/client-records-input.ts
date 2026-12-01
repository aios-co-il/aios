import { z } from "npm:zod@3.25.76";
import {
  toolInputObjectSchema,
  optionalToolTextSchema,
  nullableToolTextSchema,
} from "../tool-input-schemas.ts";
import { Constants } from "../../_shared/database.types.ts";

/** Fields consumed by createClient; parse once before executing the tool. */
export const createClientInputSchema = toolInputObjectSchema.pipe(
  z.object({
    name: optionalToolTextSchema.pipe(
      z.string({ required_error: "name is required" }),
    ),
    contact_name: nullableToolTextSchema,
    phone: nullableToolTextSchema,
    email: nullableToolTextSchema,
    notes: nullableToolTextSchema,
    agency_id: optionalToolTextSchema,
  }),
);

/** Fields consumed by updateClient; parse once before executing the tool. */
export const updateClientInputSchema = toolInputObjectSchema.pipe(
  z.object({
    client_id: optionalToolTextSchema,
    contact_name: nullableToolTextSchema,
    phone: nullableToolTextSchema,
    email: nullableToolTextSchema,
    status: z.preprocess(
      (value) => value || undefined,
      z.enum(Constants.public.Enums.client_status).optional(),
    ),
    notes: nullableToolTextSchema,
    follow_up_date: nullableToolTextSchema,
  }),
);

/** Fields consumed by updateClientStatus; parse once before executing the tool. */
export const updateClientStatusInputSchema = toolInputObjectSchema.pipe(
  z.object({
    client_id: optionalToolTextSchema,
    status: z.preprocess(
      (value) => value || undefined,
      z.enum(Constants.public.Enums.client_status).optional(),
    ),
  }),
);
