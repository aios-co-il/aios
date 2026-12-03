import { skipToken, useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { paginateQuery } from "@/lib/exportLeads";

import type { EnrollLead } from "./enrollLeads";

const LEAD_COLUMNS =
  "id, tenant_id, status, response_status, contact_name, company_name, phone, email, agency_id, sales_person_id";

/** The query key prefix the enrollment invalidates when it finishes. */
export const ENROLL_CANDIDATES_KEY = "enroll-candidates";

/**
 * The tenant's leads in a pipeline stage, and the ids of the leads this flow
 * already ran on by hand.
 */
export function useEnrollCandidates(automationId: string, stage: string) {
  const { tenantId } = useCurrentTenant();

  return useQuery({
    queryKey: [ENROLL_CANDIDATES_KEY, tenantId, automationId, stage],
    queryFn:
      tenantId && stage
        ? async () => ({
            leads: await leadsInStage(tenantId, stage),
            enrolledLeadIds: await enrolledLeadIds(tenantId, automationId),
          })
        : skipToken,
  });
}

/** Active (not archived) leads of the tenant in the stage, newest first, every page. */
function leadsInStage(
  tenantId: string,
  stage: string,
): Promise<Array<EnrollLead>> {
  return paginateQuery(async (from, to) => {
    const { data, error } = await supabase
      .from("leads")
      .select(LEAD_COLUMNS)
      .eq("tenant_id", tenantId)
      .eq("status", stage)
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to);
    if (error) {
      throw error;
    }
    return data;
  });
}

/**
 * Leads this flow ran on when started by id. Runs a stage change started are
 * stored without the automation id, so they are not counted here (AIO-707).
 */
async function enrolledLeadIds(
  tenantId: string,
  automationId: string,
): Promise<Set<string>> {
  const rows = await paginateQuery(async (from, to) => {
    const { data, error } = await supabase
      .from("automation_executions")
      .select("entity_id")
      .eq("tenant_id", tenantId)
      .eq("automation_id", automationId)
      .not("entity_id", "is", null)
      .order("id")
      .range(from, to);
    if (error) {
      throw error;
    }
    return data;
  });
  return new Set(rows.flatMap((row) => (row.entity_id ? [row.entity_id] : [])));
}
