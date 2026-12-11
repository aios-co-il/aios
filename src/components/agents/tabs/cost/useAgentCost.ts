import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { startOfDay, subDays } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import {
  type CostLogRow,
  type CostRange,
  daysOf,
  summarizeCost,
} from "./costStats";

/** The agent's logged runs in the range, summed for the dashboard. */
export function useAgentCost(
  agent: { id: string; tenant_id: string },
  range: CostRange,
) {
  const days = daysOf(range);
  const fromDate = useMemo(
    () => startOfDay(subDays(new Date(), days - 1)).toISOString(),
    [days],
  );
  const { data, isLoading } = useQuery({
    queryKey: ["agent-cost", agent.id, range],
    queryFn: () => readCostRows(agent, fromDate),
  });
  const stats = useMemo(() => summarizeCost(data || [], days), [data, days]);
  return { stats, isLoading };
}

/** The agent's runs (within its own tenant) since `fromDate`, oldest first. */
async function readCostRows(
  agent: { id: string; tenant_id: string },
  fromDate: string,
) {
  const { data, error } = await supabase
    .from("agent_action_log")
    .select(
      "created_at,status,tokens_in,tokens_out,cost_usd,duration_ms,model,action_type",
    )
    .eq("agent_id", agent.id)
    .eq("tenant_id", agent.tenant_id)
    .gte("created_at", fromDate)
    .order("created_at", { ascending: true })
    .limit(5000);
  if (error) {
    throw error;
  }
  return (data || []) satisfies Array<CostLogRow>;
}
