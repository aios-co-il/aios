import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { json } from "./respond.ts";

export type SourceClient = {
  // deno-lint-ignore no-explicit-any
  client: any;
  sourceTenantId: string;
  orgType: "root" | "organization" | "sub_organization";
  warnings: Array<string>;
};

/** The clients columns the new org is made from; each one is a real column. */
export const SOURCE_CLIENT_COLUMNS = [
  "id",
  "name",
  "contact_name",
  "phone",
  "email",
  "agency_id",
  "tenant_id",
  "industry",
  "monthly_budget",
  "start_date",
  "status",
  "website",
  "notes",
  "folder_link",
  "retainer",
  "is_seo_client",
  "manychat_subscriber_id",
  "active_chat_provider",
  "mood_status",
  "whatsapp_avatar_url",
  "attachments",
  "folder_links",
  "whatsapp_group_id",
  "end_date",
  "tier",
  "services",
  "health_score",
  "overall_status",
  "active_flags",
  "meta_ads_account_id",
  "google_ads_account_id",
  "ga_property_id",
  "gsc_site_url",
  "ahrefs_domain",
  "monthly_fixed_expense",
  "is_ecommerce",
] as const;

/**
 * The client the new org is made from. Only a super admin or an owner,
 * team manager or agency owner of the client's tenant may use it; a
 * sub-organization cannot get another level below it.
 */
export async function loadSourceClient(
  admin: SupabaseClient,
  client_id: string,
  // deno-lint-ignore no-explicit-any
  userRoles: Array<any> | null,
  isSuperAdmin: boolean,
): Promise<SourceClient | Response> {
  // tenant-scope: read by id, then the caller's role on client.tenant_id is checked below
  const { data, error: clientErr } = await admin
    .from("clients")
    .select(SOURCE_CLIENT_COLUMNS.join(", "))
    .eq("id", client_id)
    .maybeSingle();
  const client = data as SourceClient["client"] | null;

  if (clientErr) {
    console.error("create-org-for-client: client read failed", clientErr);
    return json({ error: `Could not read client: ${clientErr.message}` }, 500);
  }
  if (!client) {
    return json({ error: "Client not found" }, 404);
  }
  const sourceTenantId: string = client.tenant_id;

  const ADMIN_ROLES = new Set(["owner", "team_manager", "agency_owner"]);
  const hasAccess =
    isSuperAdmin ||
    (userRoles || []).some(
      (r: any) => r.tenant_id === sourceTenantId && ADMIN_ROLES.has(r.role),
    );
  if (!hasAccess) {
    return json({ error: "Insufficient permissions" }, 403);
  }

  const { data: sourceTenant } = await admin
    .from("tenants")
    .select("org_type, parent_tenant_id")
    .eq("id", sourceTenantId)
    .maybeSingle();

  let orgType: "root" | "organization" | "sub_organization" = "organization";
  if (sourceTenant?.org_type === "root") {
    orgType = "organization";
  } else if (sourceTenant?.org_type === "organization") {
    orgType = "sub_organization";
  } else if (isSuperAdmin) {
    orgType = "organization";
  }

  const warnings: Array<string> = [];
  if (orgType === "sub_organization") {
    warnings.push(
      "ארגון היעד יהיה תת-ארגון (ארגון המקור עצמו הוא תת-ארגון). לא ניתן ליצור רמה נוספת בהיררכיה.",
    );
    return json(
      {
        error:
          "Cannot create sub-sub-organization — source is already a sub_organization",
      },
      400,
    );
  }

  return { client, sourceTenantId, orgType, warnings };
}
