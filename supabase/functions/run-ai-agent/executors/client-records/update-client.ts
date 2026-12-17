import { z } from "npm:zod@3.25.76";
import {
  toolInputObjectSchema,
  optionalToolTextSchema,
  nullableToolTextSchema,
} from "../../tool-input-schemas.ts";
import type { ClientFields, ClientToolContext } from "../client-contracts.ts";
import {
  Constants,
  type TablesUpdate,
} from "../../../_shared/database.types.ts";
import { assertCallerCanAccessClient } from "../../../_shared/auth-helpers.ts";
import {
  clientTimelineRangeValid,
  parseClientTimelineDateArg,
} from "../../../_shared/client-timeline-date.ts";

/** Applies client field changes after checking caller access. */
export async function executeUpdateClient(
  args: ClientFields & { client_id: string },
  context: ClientToolContext,
) {
  const { supabase, accessibleTenantIds, callerScope } = context;
  const input = updateClientInputSchema.parse(args);

  await assertCallerCanAccessClient(
    supabase,
    input.client_id ?? "",
    callerScope,
  );

  const parsedStart = parseClientTimelineDateArg(
    input.start_date,
    "start_date",
  );
  const parsedEnd = parseClientTimelineDateArg(input.end_date, "end_date");

  let storedStart: string | null = null;
  let storedEnd: string | null = null;
  if (parsedStart !== undefined || parsedEnd !== undefined) {
    // tenant-scope: accessibleTenantIds after assertCallerCanAccessClient on this client.
    const { data: stored, error: storedError } = await supabase
      .from("clients")
      .select("start_date, end_date")
      .eq("id", input.client_id ?? "")
      .in("tenant_id", accessibleTenantIds)
      .maybeSingle();
    if (storedError) {
      throw storedError;
    }
    storedStart = stored?.start_date ?? null;
    storedEnd = stored?.end_date ?? null;
  }

  const effectiveStart = parsedStart !== undefined ? parsedStart : storedStart;
  const effectiveEnd = parsedEnd !== undefined ? parsedEnd : storedEnd;
  if (!clientTimelineRangeValid(effectiveStart, effectiveEnd)) {
    throw new Error("end_date must be on or after start_date");
  }

  const updates: TablesUpdate<"clients"> = {};
  if (args.name) {
    updates.name = String(args.name);
  }
  if (input.contact_name !== undefined) {
    updates.contact_name = input.contact_name;
  }
  if (input.phone !== undefined) {
    updates.phone = input.phone;
  }
  if (input.email !== undefined) {
    updates.email = input.email;
  }
  if (input.status) {
    updates.status = input.status;
  }
  if (input.notes !== undefined) {
    updates.notes = input.notes;
  }
  if (input.follow_up_date !== undefined) {
    updates.follow_up_date = input.follow_up_date;
  }
  if (parsedStart !== undefined) {
    updates.start_date = parsedStart;
  }
  if (parsedEnd !== undefined) {
    updates.end_date = parsedEnd;
  }
  // tenant-scope: accessibleTenantIds after assertCallerCanAccessClient on this client.
  const { data, error } = await supabase
    .from("clients")
    .update(updates)
    .eq("id", input.client_id ?? "")
    .in("tenant_id", accessibleTenantIds)
    .select("id, name, status")
    .single();
  if (error) {
    throw error;
  }
  return data;
}

const updateClientInputSchema = toolInputObjectSchema.pipe(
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
    start_date: nullableToolTextSchema,
    end_date: nullableToolTextSchema,
  }),
);
