import { skipToken, useQuery } from "@tanstack/react-query";

import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { supabase } from "@/integrations/supabase/client";

import { SKIPPED_RUN_PREFIX } from "../../../../supabase/functions/_shared/automations/skipped-run-log.ts";

/**
 * The `automation_logs` rows that are an entry: not skipped before the first
 * step, not a test, and not the continuation of a run after its delay step.
 */
const ENTRY_FILTER = `and(${[
  `or(error_message.is.null,error_message.not.like."${SKIPPED_RUN_PREFIX}*")`,
  "or(payload->>test.is.null,payload->>test.neq.true)",
  "or(response->>resumed.is.null,response->>resumed.neq.true)",
].join(",")})`;

/** How many times each automation of the current org was entered, by automation id. */
export function useEntryCounts() {
  const { tenantId } = useCurrentTenant();
  return useQuery({
    queryKey: ["automations", tenantId, "entry-counts"],
    queryFn: tenantId ? () => readEntryCounts(tenantId) : skipToken,
  });
}

async function readEntryCounts(tenantId: string): Promise<Map<string, number>> {
  const { data, error } = await supabase
    .from("automations")
    .select("id, automation_logs(count)")
    .eq("tenant_id", tenantId)
    .or(ENTRY_FILTER, { referencedTable: "automation_logs" });
  if (error) {
    console.error("[entry-counts] read failed:", error);
    throw error;
  }
  return new Map(data.map((row) => [row.id, row.automation_logs[0].count]));
}
