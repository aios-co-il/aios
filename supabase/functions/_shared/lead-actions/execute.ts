// Lead actions for the automation engine: attach CRM tags to the trigger's
// lead, or move it to another agency. Both write only when the flow runs, so
// a later manual change to the lead is never overridden or blocked.
//
//   add_lead_tag   { tag_ids: string[] }
//   assign_agency  { agency_id: string }
import type { DbClient } from "../supabase-clients.ts";
import type { LeadActionType } from "./action-types.ts";
import { resolveTriggerLeadId, text } from "./resolve-lead.ts";

/** `chat_contact_tags.user_id` for tags the system attaches, not a person. */
export const SYSTEM_TAGGER_ID = "00000000-0000-0000-0000-000000000000";

export type LeadActionResult =
  | { success: true; lead_id: string; tag_ids: Array<string> }
  | { success: true; lead_id: string; agency_id: string }
  | { success: false; skipped: true; reason: "no_lead" };

/** Runs one lead action on the lead the trigger is about. */
export async function executeLeadAction(
  db: DbClient,
  tenantId: string,
  actionType: LeadActionType,
  config: Record<string, unknown>,
  data: Record<string, unknown>,
  triggerType?: string | null,
): Promise<LeadActionResult> {
  const leadId = await resolveTriggerLeadId(db, tenantId, data, triggerType);
  if (!leadId) {
    console.warn(`[lead-actions] ${actionType}: no lead in tenant ${tenantId}`);
    return { success: false, skipped: true, reason: "no_lead" };
  }

  if (actionType === "add_lead_tag") {
    const tagIds = await addLeadTags(db, tenantId, leadId, config);
    return { success: true, lead_id: leadId, tag_ids: tagIds };
  }
  const agencyId = await assignLeadAgency(db, tenantId, leadId, config);
  return { success: true, lead_id: leadId, agency_id: agencyId };
}

/** Attaches the configured tenant tags; a tag already on the lead is kept as is. */
async function addLeadTags(
  db: DbClient,
  tenantId: string,
  leadId: string,
  config: Record<string, unknown>,
): Promise<Array<string>> {
  const wanted = Array.isArray(config.tag_ids)
    ? config.tag_ids.filter(
        (id): id is string => typeof id === "string" && !!id,
      )
    : [];
  if (wanted.length === 0) {
    throw new Error("add_lead_tag: no tags configured");
  }

  const { data: tags, error: tagsError } = await db
    .from("chat_tags")
    .select("id")
    .eq("tenant_id", tenantId)
    .in("id", wanted);
  if (tagsError) {
    throw new Error(`Tag lookup failed: ${tagsError.message}`);
  }
  const tagIds = (tags ?? []).map((t) => t.id);
  if (tagIds.length === 0) {
    throw new Error("add_lead_tag: none of the configured tags exist");
  }

  const { error } = await db.from("chat_contact_tags").upsert(
    tagIds.map((tagId) => ({
      tag_id: tagId,
      lead_id: leadId,
      tenant_id: tenantId,
      user_id: SYSTEM_TAGGER_ID,
    })),
    { onConflict: "tag_id,lead_id", ignoreDuplicates: true },
  );
  if (error) {
    throw new Error(`Tagging lead failed: ${error.message}`);
  }
  return tagIds;
}

/** Moves the lead to the configured agency, owned by or shared with the tenant. */
async function assignLeadAgency(
  db: DbClient,
  tenantId: string,
  leadId: string,
  config: Record<string, unknown>,
): Promise<string> {
  const agencyId = text(config.agency_id);
  if (!agencyId) {
    throw new Error("assign_agency: no agency configured");
  }
  if (!(await agencyAvailable(db, tenantId, agencyId))) {
    throw new Error("assign_agency: agency is not available to this tenant");
  }

  const { error } = await db
    .from("leads")
    .update({ agency_id: agencyId })
    .eq("tenant_id", tenantId)
    .eq("id", leadId);
  if (error) {
    throw new Error(`Assigning agency failed: ${error.message}`);
  }
  return agencyId;
}

/** Whether the tenant owns the agency or has been given access to it. */
async function agencyAvailable(
  db: DbClient,
  tenantId: string,
  agencyId: string,
): Promise<boolean> {
  const [owned, shared] = await Promise.all([
    db
      .from("agencies")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("id", agencyId)
      .maybeSingle(),
    db
      .from("agency_tenant_access")
      .select("agency_id")
      .eq("accessing_tenant_id", tenantId)
      .eq("agency_id", agencyId)
      .limit(1)
      .maybeSingle(),
  ]);
  if (owned.error || shared.error) {
    throw new Error(
      `Agency lookup failed: ${(owned.error ?? shared.error)?.message}`,
    );
  }
  return Boolean(owned.data || shared.data);
}
