/**
 * verify-leads-manychat: checks up to `limit` of the tenant's leads that have
 * a phone against ManyChat and answers a summary and one result per lead.
 */
import { resolveCheckRequest } from "./caller.ts";
import { checkLead, type CheckedLead, type LeadResult } from "./check-lead.ts";
import { manychatApiKey } from "./integration.ts";
import { getPhoneFieldId } from "./manychat-api.ts";
import { corsHeaders, respond } from "./respond.ts";

/** The summary counts of the results. */
function summarize(results: Array<LeadResult>, checked: number) {
  function count(match: LeadResult["match"]): number {
    return results.filter((r) => r.match === match).length;
  }
  return {
    total_checked: checked,
    ok: count("ok"),
    mismatch: count("mismatch"),
    not_found: count("not_found"),
    deleted: count("deleted"),
    fixed: results.filter((r) => r.action === "fixed").length,
  };
}

/** The function's request handler. */
export async function handleVerifyLeads(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    const check = await resolveCheckRequest(req);
    if (check instanceof Response) {
      return check;
    }
    const { supabase, tenantId } = check;
    const apiKey = await manychatApiKey(supabase, tenantId);
    if (apiKey instanceof Response) {
      return apiKey;
    }
    const phoneFieldId = await getPhoneFieldId(apiKey, supabase, tenantId);
    if (!phoneFieldId) {
      return respond(
        {
          error:
            "Custom field phone_number not found in ManyChat. Please create it.",
        },
        400,
      );
    }
    const { data: leads, error: leadsError } = await supabase
      .from("leads")
      .select("id, contact_name, company_name, phone, manychat_subscriber_id")
      .eq("tenant_id", tenantId)
      .not("phone", "is", null)
      .limit(check.limit);
    if (leadsError) {
      return respond(
        { error: "Failed to fetch leads", details: leadsError },
        500,
      );
    }
    const ctx = { supabase, apiKey, phoneFieldId, autoFix: check.autoFix };
    const results: Array<LeadResult> = [];
    for (const lead of (leads || []) as Array<CheckedLead>) {
      results.push(await checkLead(ctx, lead));
    }
    const summary = summarize(results, leads?.length || 0);
    return respond({ success: true, summary, results });
  } catch (error) {
    console.error("💥 Unexpected error:", error);
    return respond(
      { error: "Internal server error", details: String(error) },
      500,
    );
  }
}
