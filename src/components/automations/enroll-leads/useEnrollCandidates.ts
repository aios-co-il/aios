import { skipToken, useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { paginateQuery } from "@/lib/exportLeads";

import { isSkippedRunLog } from "../../../../supabase/functions/_shared/automations/skipped-run-log.ts";

import type { EnrollLead } from "./enrollLeads";

const LEAD_COLUMNS =
  "id, tenant_id, status, response_status, contact_name, company_name, phone, email, agency_id, sales_person_id";

/** The query key prefix the enrollment invalidates when it finishes. */
export const ENROLL_CANDIDATES_KEY = "enroll-candidates";

/**
 * The tenant's leads in a pipeline stage, and the ids of the leads this flow
 * already reached.
 */
export function useEnrollCandidates(automationId: string, stage: string) {
  const { tenantId } = useCurrentTenant();

  return useQuery({
    queryKey: [ENROLL_CANDIDATES_KEY, tenantId, automationId, stage],
    queryFn:
      tenantId && stage
        ? async () => ({
            leads: await leadsInStage(tenantId, stage),
            reachedLeadIds: await reachedLeadIds(automationId),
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
 * Leads this flow already reached, whichever way the run started: a stage
 * change, a test or an earlier enrollment. Every run that got past its trigger
 * writes an `automation_logs` row carrying the lead id (AIO-707).
 */
async function reachedLeadIds(automationId: string): Promise<Set<string>> {
  const rows = await paginateQuery(async (from, to) => {
    const { data, error } = await supabase
      .from("automation_logs")
      .select("lead_id:payload->>lead_id, error_message")
      .eq("automation_id", automationId)
      .not("payload->>lead_id", "is", null)
      .order("id")
      .range(from, to);
    if (error) {
      throw error;
    }
    return data;
  });
  return new Set(
    rows.flatMap((row) =>
      row.lead_id && !isSkippedRunLog(row.error_message) ? [row.lead_id] : [],
    ),
  );
}
