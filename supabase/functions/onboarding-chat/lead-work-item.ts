/**
 * A finished lead's onboarding opens a marketing work item too (David, 23.12), so the plan is
 * built before the lead becomes a client. A lead has no client pipeline, so the item is the org's
 * general content (no client, no pipeline) and carries the lead's id in its payload; the
 * client's path stays createMarketingWorkItem. Every id comes from the link row.
 */
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { OnboardingLink } from "./store.ts";

/** What the marketing team is asked to do with a lead's answers. */
export const LEAD_MARKETING_INSTRUCTIONS =
  "ליד חדש סיים שיחת אונבורדינג. לבנות ממנה בריף ותוכנית שיווק לפי הסקיל client-onboarding-plan, ולהחזיר לאישור לפני שליחה ללקוח.";

/** Opens the lead's work item and stores its id on the link; a failure is logged, not thrown. */
export async function openLeadWorkItem(
  db: DbClient,
  link: OnboardingLink,
  content: string,
): Promise<void> {
  const name = link.known.business?.trim() || link.known.name?.trim();
  const { data, error } = await db
    .from("marketing_work_items")
    .insert({
      tenant_id: link.tenantId,
      client_id: null,
      pipeline_id: null,
      title: name
        ? `תוכנית שיווק מאונבורדינג · ${name}`
        : "תוכנית שיווק מאונבורדינג",
      status: "draft",
      target_channel: "כללי",
      payload: {
        brief_text: content,
        notes: LEAD_MARKETING_INSTRUCTIONS,
        instructions: LEAD_MARKETING_INSTRUCTIONS,
        content_type: "onboarding_plan",
        channel: "כללי",
        department: "copy",
        intake_source: "onboarding_chat",
        lead_id: link.leadId,
      },
      created_by: link.createdBy,
    })
    .select("id")
    .single();
  if (error || !data) {
    console.error(`onboarding-chat lead work item: ${error?.message}`);
    return;
  }
  const { error: linkError } = await db
    .from("onboarding_links")
    .update({ work_item_id: data.id })
    .eq("tenant_id", link.tenantId)
    .eq("id", link.id);
  if (linkError) {
    console.error(
      `onboarding-chat lead work item ${data.id} not linked: ${linkError.message}`,
    );
  }
}
