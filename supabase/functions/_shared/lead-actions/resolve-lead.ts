// Which of the tenant's leads an automation trigger is about.
import type { DbClient } from "../supabase-clients.ts";

/**
 * The tenant's lead the trigger is about: its `lead_id`, the record itself on
 * lead triggers, or the lead stored for the payload's Facebook leadgen id
 * (flow-only Facebook polls send no `lead_id`).
 */
export async function resolveTriggerLeadId(
  db: DbClient,
  tenantId: string,
  data: Record<string, unknown>,
  triggerType?: string | null,
): Promise<string | null> {
  const candidate =
    text(data.lead_id) ??
    (!triggerType || triggerType.startsWith("lead_") ? text(data.id) : null);
  if (candidate) {
    const { data: lead, error } = await db
      .from("leads")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("id", candidate)
      .maybeSingle();
    if (error) {
      throw new Error(`Lead lookup failed: ${error.message}`);
    }
    if (lead) {
      return lead.id;
    }
  }

  const leadgenId = text(data.facebook_leadgen_id);
  if (!leadgenId) {
    return null;
  }
  const { data: lead, error } = await db
    .from("leads")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("facebook_leadgen_id", leadgenId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new Error(`Lead lookup by leadgen id failed: ${error.message}`);
  }
  return lead?.id ?? null;
}

/** A non-empty string, or null. */
export function text(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}
