// What the meeting's summary attaches to: the requested scope (or one implied
// by the ids sent), the agency, and the team, each checked against the tenant.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { json } from "./http.ts";

const VALID_SCOPES = new Set([
  "auto",
  "client",
  "lead",
  "campaigner",
  "agency",
]);

/** The summary's scope, agency and campaigners. */
export interface SummaryTarget {
  summaryScope: string;
  agencyId: string | null;
  campaignerIds: Array<string>;
}

/** The request's fields that choose the summary target. */
export interface TargetRequest {
  client_id?: string;
  lead_id?: string;
  agency_id?: string;
  campaigner_ids?: unknown;
  summary_scope?: string;
}

/** Distinct non-empty campaigner ids from the request. */
function requestedCampaigners(ids: unknown): Array<string> {
  return Array.isArray(ids)
    ? [
        ...new Set(
          ids.filter((id): id is string => typeof id === "string" && !!id),
        ),
      ]
    : [];
}

/** The scope asked for, else the first one the request's ids imply. */
function scopeOf(body: TargetRequest, campaignerIds: Array<string>): string {
  if (VALID_SCOPES.has(body.summary_scope as string)) {
    return body.summary_scope as string;
  }
  if (body.client_id) {
    return "client";
  }
  if (body.lead_id) {
    return "lead";
  }
  if (campaignerIds.length > 0) {
    return "campaigner";
  }
  return body.agency_id ? "agency" : "auto";
}

/** The requested agency if it is the tenant's, else its default for agency or team scopes. */
async function agencyOf(
  admin: SupabaseClient,
  tenantId: string,
  requestedAgencyId: string | undefined,
  summaryScope: string,
): Promise<string | null | Response> {
  if (requestedAgencyId) {
    const { data: agency } = await admin
      .from("agencies")
      .select("id")
      .eq("id", requestedAgencyId)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    return agency
      ? requestedAgencyId
      : json({ error: "הסוכנות אינה שייכת לארגון הפעיל" }, 403);
  }
  if (summaryScope !== "agency" && summaryScope !== "campaigner") {
    return null;
  }
  const { data: agency } = await admin
    .from("agencies")
    .select("id")
    .eq("tenant_id", tenantId)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  return agency?.id || json({ error: "לא נמצאה סוכנות לשיוך הסיכום" }, 400);
}

/** The summary target, or the 400/403 answer for one the tenant does not own. */
export async function resolveSummaryTarget(
  admin: SupabaseClient,
  tenantId: string,
  body: TargetRequest,
): Promise<SummaryTarget | Response> {
  const campaignerIds = requestedCampaigners(body.campaigner_ids);
  const summaryScope = scopeOf(body, campaignerIds);
  if (summaryScope === "campaigner" && campaignerIds.length === 0) {
    return json({ error: "נא לבחור איש צוות אחד לפחות" }, 400);
  }

  const agencyId = await agencyOf(
    admin,
    tenantId,
    body.agency_id,
    summaryScope,
  );
  if (agencyId instanceof Response) {
    return agencyId;
  }

  if (campaignerIds.length > 0) {
    const { data: team } = await admin
      .from("campaigners")
      .select("id")
      .eq("tenant_id", tenantId)
      .in("id", campaignerIds);
    if ((team || []).length !== campaignerIds.length) {
      return json({ error: "אחד מאנשי הצוות אינו שייך לארגון הפעיל" }, 403);
    }
  }
  return { summaryScope, agencyId, campaignerIds };
}
