import { z } from "npm:zod@3.25.76";
import {
  toolInputObjectSchema,
  optionalToolTextSchema,
  optionalToolNumberSchema,
} from "../tool-input-schemas.ts";

/** Fields consumed by createLead; parse once before executing the tool. */
export const createLeadInputSchema = toolInputObjectSchema.pipe(
  z.object({
    company_name: optionalToolTextSchema,
    contact_name: optionalToolTextSchema,
  }),
);

/** Fields consumed by listLeads; parse once before executing the tool. */
export const listLeadsInputSchema = toolInputObjectSchema.pipe(
  z.object({
    limit: optionalToolNumberSchema,
    status: optionalToolTextSchema,
  }),
);

/** Fields consumed by updateLeadStatus; parse once before executing the tool. */
export const updateLeadStatusInputSchema = toolInputObjectSchema.pipe(
  z.object({
    status: optionalToolTextSchema,
    lead_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "lead_id is required" }),
    ),
  }),
);

/** Fields consumed by addLeadUpdate; parse once before executing the tool. */
export const addLeadUpdateInputSchema = toolInputObjectSchema.pipe(
  z.object({
    lead_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "lead_id is required" }),
    ),
    content: optionalToolTextSchema.pipe(
      z.string({ required_error: "content is required" }),
    ),
  }),
);

/** Fields consumed by updateLead; parse once before executing the tool. */
export const updateLeadInputSchema = toolInputObjectSchema.pipe(
  z.object({
    lead_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "lead_id is required" }),
    ),
  }),
);

/** Fields consumed by deleteLead; parse once before executing the tool. */
export const deleteLeadInputSchema = toolInputObjectSchema.pipe(
  z.object({
    lead_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "lead_id is required" }),
    ),
  }),
);
