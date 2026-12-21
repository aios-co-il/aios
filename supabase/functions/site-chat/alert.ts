import { sendStaffAlert } from "../_shared/staff-alert/send.ts";
import { tenantOwnerUserId } from "../_shared/staff-alert/tenant-owner.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { leadAlertText, type ReadyLead } from "./lead.ts";

/**
 * WhatsApps the org's owner about a new chat lead from Carmen's primary line (sendStaffAlert),
 * and logs how it ended. A missing owner phone or line is logged, never thrown: the lead exists.
 */
export async function alertOwner(
  db: DbClient,
  tenantId: string,
  lead: ReadyLead,
): Promise<void> {
  const ownerId = await tenantOwnerUserId(db, tenantId);
  if (!ownerId) {
    console.error(`site-chat: org ${tenantId} has no owner to alert`);
    return;
  }
  // tenant-scope: the owner's own profile, found through the org's user_roles row above.
  const { data, error } = await db
    .from("profiles")
    .select("phone")
    .eq("id", ownerId)
    .maybeSingle();
  if (error) {
    throw new Error(`owner phone lookup failed: ${error.message}`);
  }
  if (!data?.phone) {
    console.error(`site-chat: owner of org ${tenantId} has no phone`);
    return;
  }
  const result = await sendStaffAlert({
    supabase: db,
    supabaseUrl: Deno.env.get("SUPABASE_URL") ?? "",
    serviceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    tenantId,
    phone: data.phone,
    message: leadAlertText(lead),
  });
  if (!result.sent) {
    console.error(
      `site-chat: lead alert ${result.status}: ${result.error ?? ""}`,
    );
  }
}
