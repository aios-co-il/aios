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
  const phone = await ownerAlertPhone(db, tenantId, ownerId);
  if (!phone) {
    console.error(`site-chat: owner of org ${tenantId} has no phone`);
    return;
  }
  const result = await sendStaffAlert({
    supabase: db,
    supabaseUrl: Deno.env.get("SUPABASE_URL") ?? "",
    serviceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    tenantId,
    phone,
    message: leadAlertText(lead),
  });
  if (!result.sent) {
    console.error(
      `site-chat: lead alert ${result.status}: ${result.error ?? ""}`,
    );
  }
}

type PhoneReader = Pick<DbClient, "from">;

/**
 * The phone to alert the org's owner on: their profile phone, else the phone of their campaigner
 * row in this org (where staff phones usually live). Null when neither is set.
 */
export async function ownerAlertPhone(
  db: PhoneReader,
  tenantId: string,
  ownerId: string,
): Promise<string | null> {
  // tenant-scope: the owner's own profile, found through the org's user_roles row.
  const { data: profile, error } = await db
    .from("profiles")
    .select("phone, campaigner_id")
    .eq("id", ownerId)
    .maybeSingle();
  if (error) {
    throw new Error(`owner phone lookup failed: ${error.message}`);
  }
  if (profile?.phone) {
    return profile.phone;
  }
  if (!profile?.campaigner_id) {
    return null;
  }
  const { data: campaigner, error: campaignerError } = await db
    .from("campaigners")
    .select("phone")
    .eq("tenant_id", tenantId)
    .eq("id", profile.campaigner_id)
    .maybeSingle();
  if (campaignerError) {
    throw new Error(
      `owner campaigner phone lookup failed: ${campaignerError.message}`,
    );
  }
  return campaigner?.phone || null;
}
