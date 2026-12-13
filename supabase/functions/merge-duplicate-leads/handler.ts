/** merge-duplicate-leads: merges the tenant's leads that share a phone. */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { requireAuth } from "../_shared/security.ts";
import { userClient } from "../_shared/supabase-clients.ts";
import { authorizeMergeRequest } from "./caller-access.ts";
import { duplicateGroups } from "./duplicate-groups.ts";
import {
  type GroupResult,
  mergeGroup,
  type MergeResults,
} from "./group-merge.ts";
import { masterFirst } from "./master-choice.ts";
import { corsHeaders, respond, stoppedRunResponse } from "./respond.ts";
import { readTenantLeads } from "./tenant-leads.ts";

/** The service-role client; throws without the Supabase environment. */
function serviceClient() {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Missing Supabase environment variables");
  }
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** An empty run summary. */
function emptyResults(): MergeResults {
  return {
    groups_processed: 0,
    leads_deleted: 0,
    tags_transferred: 0,
    updates_transferred: 0,
    tasks_transferred: 0,
    messages_transferred: 0,
    statuses_updated: 0,
    details: [],
  };
}

/** Answers one request: refuses, or merges (or, on a dry run, lists) groups. */
export async function handleMergeDuplicates(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    // Only the tenant's owner, or a super admin acting in it, may merge and
    // delete its leads; the service-role client below does the work after.
    const access = await authorizeMergeRequest(
      await requireAuth(req),
      req,
      () => userClient(req.headers.get("Authorization") ?? ""),
    );
    if (!access.allowed) {
      return respond(access.status, { error: access.error });
    }
    const { tenantId, dryRun } = access;
    const supabase = serviceClient();
    // The answer is not used; the leads are grouped below. Kept as it was.
    await supabase.rpc("get_duplicate_lead_phones", { p_tenant_id: tenantId });
    const groups = await duplicateGroups(
      supabase,
      await readTenantLeads(supabase, tenantId),
    );
    const results = emptyResults();
    for (const group of groups) {
      const [master, ...duplicates] = masterFirst(group.leads);
      const groupResult: GroupResult = {
        phone: group.normalized_phone,
        master_id: master.id,
        master_name: master.company_name,
        duplicates_to_delete: duplicates.map((d) => d.id),
        actions: [],
      };
      if (!dryRun) {
        const merge = {
          tenantId,
          phone: group.normalized_phone,
          master,
          duplicates,
        };
        try {
          await mergeGroup(supabase, merge, results, groupResult.actions);
        } catch (error) {
          return stoppedRunResponse(results, error);
        }
      } else {
        groupResult.actions.push("DRY RUN - no changes made");
      }
      results.groups_processed++;
      results.details.push(groupResult);
    }
    return respond(200, results);
  } catch (error) {
    console.error("Error in merge-duplicate-leads:", error);
    // Database errors are plain objects with a message, not Error instances.
    return respond(500, { error: (error as { message?: string }).message });
  }
}
