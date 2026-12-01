import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import { Constants } from "../../_shared/database.types.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { assertCallerCanAccessClient } from "../../_shared/auth-helpers.ts";
import { setClientMoodStatus } from "../client-health-status.ts";
import { recordHealthCardEntryAfterUpdate } from "../carmen-client-card-tools.ts";

type UpdateClientHealthArgs = {
  client_id: string;
  mood_status: "happy" | "wavering" | "churn_risk";
  communication_status?: "normal" | "sensitive" | "complaint";
  note: string;
};

/** Preserves the existing update_client_health executor and side-effect order. */
export async function executeUpdateClientHealth(
  args: UpdateClientHealthArgs,
  context: ToolExecutionContext,
) {
  const input = updateClientHealthInputSchema.parse(args);

  const {
    supabase,
    tenantId,
    userId,
    humanRequesterUserId,
    accessibleTenantIds,
    callerScope,
  } = context;

  await assertCallerCanAccessClient(supabase, input.client_id, callerScope);
  // Resolve an actor user for audit/update visibility even in background "system" runs
  let effectiveUserId = userId !== "system" ? userId : null;
  if (!effectiveUserId) {
    const { data: ownerRole } = await supabase
      .from("user_roles")
      .select("user_id")
      .in("tenant_id", accessibleTenantIds)
      .eq("role", "owner")
      .limit(1)
      .maybeSingle();

    effectiveUserId = ownerRole?.user_id || null;
  }

  const moodStatus = input.mood_status;
  if (moodStatus == null) {
    throw new Error("mood_status is required");
  }

  // 1. Update mood_status on client
  await setClientMoodStatus(supabase, {
    tenantId,
    clientId: input.client_id,
    moodStatus: moodStatus,
  });

  // 2. Create communication_log entry
  const commStatus =
    input.communication_status ||
    (input.mood_status === "happy"
      ? "normal"
      : input.mood_status === "wavering"
        ? "sensitive"
        : "complaint");
  const { error: logErr } = await supabase.from("communication_logs").insert({
    client_id: input.client_id,
    tenant_id: tenantId,
    status: commStatus,
    interaction_type: "system_alert",
    note: input.note,
    updated_by: effectiveUserId,
  });
  if (logErr) {
    throw logErr;
  }

  // 3. Card entry as source carmen, so it never counts as client contact.
  const cardEntry = await recordHealthCardEntryAfterUpdate(supabase, {
    tenantId,
    clientId: input.client_id,
    note: input.note,
    moodStatus: moodStatus,
    requesterUserId: humanRequesterUserId,
    tool: "update_client_health",
  });

  return {
    success: true,
    client_id: input.client_id,
    mood_status: input.mood_status,
    communication_status: commStatus,
    user_id: effectiveUserId,
    ...cardEntry,
  };
}

/** Fields consumed by updateClientHealth; parse once before executing the tool. */
const updateClientHealthInputSchema = toolInputObjectSchema.pipe(
  z.object({
    client_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "client_id is required" }),
    ),
    mood_status: z.preprocess(
      (value) => value || undefined,
      z.enum(Constants.public.Enums.client_mood_status).optional(),
    ),
    communication_status: optionalToolTextSchema,
    note: optionalToolTextSchema.pipe(
      z.string({ required_error: "note is required" }),
    ),
  }),
);
