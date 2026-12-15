import { toolInputObjectSchema } from "../../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { nullableToolTextSchema } from "../../tool-input-schemas.ts";
import { Constants } from "../../../_shared/database.types.ts";
import type { TablesUpdate } from "../../../_shared/database.types.ts";

export interface LeadFields {
  company_name?: string;
  contact_name?: string | null;
  phone?: string | null;
  email?: string | null;
  source?: string;
  notes?: string | null;
  follow_up_date?: string | null;
}

/** Preserves the lead update field selection and undefined-value handling. */
export function leadUpdateFields(args: LeadFields): TablesUpdate<"leads"> {
  const input = leadUpdateFieldsInputSchema.parse(args);

  const updates: TablesUpdate<"leads"> = {};
  if (input.company_name) {
    updates.company_name = input.company_name;
  }
  if (args.contact_name !== undefined) {
    updates.contact_name = input.contact_name;
  }
  if (args.phone !== undefined) {
    updates.phone = input.phone;
  }
  if (args.email !== undefined) {
    updates.email = input.email;
  }
  if (args.source !== undefined) {
    updates.source = input.source;
  }
  if (args.notes !== undefined) {
    updates.notes = input.notes;
  }
  if (args.follow_up_date !== undefined) {
    updates.follow_up_date = input.follow_up_date;
  }
  return updates;
}

const optionalLeadCompanyNameSchema = z
  .union([z.string(), z.number().transform(String)])
  .optional();

/** Fields consumed by leadUpdateFields; parse once before executing the tool. */
const leadUpdateFieldsInputSchema = toolInputObjectSchema.pipe(
  z.object({
    company_name: optionalLeadCompanyNameSchema,
    contact_name: nullableToolTextSchema,
    phone: nullableToolTextSchema,
    email: nullableToolTextSchema,
    source: z.preprocess(
      (value) => value || undefined,
      z.enum(Constants.public.Enums.lead_source).optional(),
    ),
    notes: nullableToolTextSchema,
    follow_up_date: nullableToolTextSchema,
  }),
);
