import { createTaskInputSchema } from "./create-task-input.ts";
import type { CreateTaskArgs } from "./task-creation.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { tryCreateCalendarEventForTask } from "./task-calendar.ts";

/** Preserves the existing create_task executor and side-effect order. */
export async function executeCreateTask(
  args: CreateTaskArgs,
  context: ToolExecutionContext,
) {
  const input = createTaskInputSchema.parse(args);

  const {
    supabase,
    tenantId,
    actorUserId,
    callerCampaignerId,
    accessibleTenantIds,
  } = context;

  let campaignerId: string | null | undefined = input.campaigner_id;
  let agencyId = null;
  // Priority: 1) explicit arg, 2) caller identity (from WhatsApp phone), 3) user profile, 4) tenant owner
  if (!campaignerId && callerCampaignerId) {
    campaignerId = callerCampaignerId;
  }
  if (!campaignerId && actorUserId) {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("campaigner_id")
      .eq("id", actorUserId)
      .single();
    if (profileError) {
      throw profileError;
    }
    campaignerId = profile?.campaigner_id;
  }
  // Fallback for system/WhatsApp without phone match: assign to tenant owner
  if (!campaignerId) {
    const { data: ownerRole } = await supabase
      .from("user_roles")
      .select("user_id")
      .eq("role", "owner")
      .limit(1)
      .maybeSingle();
    if (ownerRole?.user_id) {
      const { data: ownerProfile } = await supabase
        .from("profiles")
        .select("campaigner_id")
        .eq("id", ownerRole.user_id)
        .maybeSingle();
      campaignerId = ownerProfile?.campaigner_id;
    }
  }
  // A task for a client belongs to that client's agency — the campaigner's
  // own agency would file it under the wrong one on the tasks board.
  if (input.client_id) {
    const { data: taskClient, error: taskClientError } = await supabase
      .from("clients")
      .select("agency_id")
      .eq("id", input.client_id)
      .maybeSingle();
    if (taskClientError) {
      throw taskClientError;
    }
    agencyId = taskClient?.agency_id || null;
  }
  // Without a client: the organization's default agency when the campaigner
  // belongs to it, else one of theirs. An unordered "first" filed a personal
  // task under a random agency of eight (AIO-578).
  if (!agencyId && campaignerId) {
    const { data: campAgencies } = await supabase
      .from("campaigner_agencies")
      .select("agency_id, agencies(is_default)")
      .eq("campaigner_id", campaignerId);
    agencyId = pickCampaignerAgency(campAgencies);
  }
  if (!agencyId) {
    const { data: defaultAgency } = await supabase
      .from("agencies")
      .select("id")
      .in("tenant_id", accessibleTenantIds)
      .eq("is_default", true)
      .limit(1)
      .maybeSingle();
    if (defaultAgency) {
      agencyId = defaultAgency.id;
    } else {
      const { data: fallbackAgency } = await supabase
        .from("agencies")
        .select("id")
        .in("tenant_id", accessibleTenantIds)
        .order("created_at", { ascending: true })
        .limit(1)
        .single();
      agencyId = fallbackAgency?.id;
    }
  }
  // The authenticated/WhatsApp caller is the person who gave the task.
  // Service-role inserts do not receive the tasks.created_by auth.uid()
  // default, so persist it explicitly for attribution and notifications.
  if (agencyId == null) {
    throw new Error("tasks.agency_id is required");
  }
  const { data, error } = await supabase
    .from("tasks")
    .insert({
      title: input.title,
      agency_id: agencyId,
      campaigner_id: campaignerId,
      tenant_id: tenantId,
      priority: input.priority ?? 5,
      status: "open",
      task_type: "other",
      client_id: input.client_id || null,
      lead_id: input.lead_id || null,
      due_date: input.due_date,
      due_time: input.due_time,
      notes: input.notes,
      duration_minutes: input.duration_minutes ?? null,
      created_by: actorUserId,
    })
    .select("id, title, status")
    .single();
  if (error) {
    throw error;
  }
  // Auto-sync to Google Calendar — fire-and-forget; never fails the create_task call
  if (data?.id && input.due_date && input.due_time && campaignerId) {
    tryCreateCalendarEventForTask(
      supabase,
      data.id,
      input.title,
      input.due_date ?? "",
      input.due_time ?? "",
      input.duration_minutes ?? null,
      campaignerId,
    ).catch((e) =>
      console.warn("[create_task] calendar sync uncaught:", e?.message),
    );
  }
  return { task_id: data.id, title: data.title, status: data.status };
}

/** One of the campaigner's agency links (`campaigner_agencies` with `agencies(is_default)`). */
interface CampaignerAgencyRow {
  agency_id: string;
  agencies: { is_default: boolean | null } | null;
}

/** The campaigner's default agency if they have one, else their first, else null. */
export function pickCampaignerAgency(
  rows: ReadonlyArray<CampaignerAgencyRow> | null,
): string | null {
  if (!rows?.length) {
    return null;
  }
  const preferred = rows.find((row) => row.agencies?.is_default) ?? rows[0];
  return preferred.agency_id;
}
