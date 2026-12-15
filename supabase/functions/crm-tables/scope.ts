import type { Db } from "./clients.ts";

/** A campaigner's agencies and clients. */
export type CampaignerScope = {
  campaignerId: string;
  agencyIds: Set<string>;
  clientIds: Set<string>;
};

/** The clients an SEO user may write tables for; null when the user has no SEO scope. */
export async function getSeoClientIds(
  admin: Db,
  userId: string,
): Promise<Set<string> | null> {
  if (!(await userHasSeoScope(admin, userId))) {
    return null;
  }

  const { data: clientIds } = await admin.rpc("get_user_client_ids", {
    _user_id: userId,
  });
  return new Set((clientIds || []).filter(Boolean));
}

/**
 * A campaigner's scope = the agencies they're assigned to (campaigner_agencies)
 * + the clients they're on (client_team). crm_tables has no INSERT/UPDATE RLS
 * policies for campaigners, so the service-role fallbacks authorize against
 * this scope explicitly instead of widening RLS. Null for a non-campaigner.
 */
export async function getCampaignerScope(
  admin: Db,
  userId: string,
): Promise<CampaignerScope | null> {
  const [{ data: campaignerRole }, { data: profileRow }] = await Promise.all([
    admin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "campaigner")
      .limit(1)
      .maybeSingle(),
    admin
      .from("profiles")
      .select("campaigner_id")
      .eq("id", userId)
      .maybeSingle(),
  ]);
  if (!campaignerRole || !profileRow?.campaigner_id) {
    return null;
  }

  const [{ data: agencyRows }, { data: teamRows }] = await Promise.all([
    admin
      .from("campaigner_agencies")
      .select("agency_id")
      .eq("campaigner_id", profileRow.campaigner_id),
    admin
      .from("client_team")
      .select("client_id")
      .eq("campaigner_id", profileRow.campaigner_id),
  ]);
  return {
    campaignerId: profileRow.campaigner_id,
    agencyIds: new Set((agencyRows || []).map((r) => r.agency_id)),
    clientIds: new Set((teamRows || []).map((r) => r.client_id)),
  };
}

/** Whether the client is on the campaigner's team or in one of their agencies. */
export async function isClientInCampaignerScope(
  admin: Db,
  clientId: string,
  scope: CampaignerScope,
): Promise<boolean> {
  if (scope.clientIds.has(clientId)) {
    return true;
  }
  const { data: clientRow } = await admin
    .from("clients")
    .select("id, agency_id")
    .eq("id", clientId)
    .maybeSingle();
  return !!clientRow?.agency_id && scope.agencyIds.has(clientRow.agency_id);
}

/** Whether the user has the SEO role, SEO staff flag or an SEO campaigner tag. */
async function userHasSeoScope(admin: Db, userId: string): Promise<boolean> {
  const { data: hasScope, error } = await admin.rpc("user_has_seo_scope", {
    _user_id: userId,
  });
  if (!error) {
    return !!hasScope;
  }

  const [{ data: seoRole }, { data: isSeoStaff }] = await Promise.all([
    admin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "seo")
      .limit(1)
      .maybeSingle(),
    admin.rpc("is_seo_staff", { _user_id: userId }),
  ]);
  if (seoRole || isSeoStaff) {
    return true;
  }

  const { data: profileRow } = await admin
    .from("profiles")
    .select("campaigner_id")
    .eq("id", userId)
    .maybeSingle();
  if (!profileRow?.campaigner_id) {
    return false;
  }

  const { data: campaignerRow } = await admin
    .from("campaigners")
    .select("role")
    .eq("id", profileRow.campaigner_id)
    .maybeSingle();
  const tags = Array.isArray(campaignerRow?.role) ? campaignerRow.role : [];
  return tags.includes("SEO");
}
