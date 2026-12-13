import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Statuses the history tab lists. */
const HISTORY_STATUSES = [
  "approved",
  "executing",
  "rejected",
  "executed",
  "failed",
  "expired",
];

/**
 * The agent's approval-queue rows for one tab: pending rows (polled every
 * 10 seconds) or decided ones, newest first, at most 100.
 */
export function useAgentApprovals(agentId: string, tab: string) {
  return useQuery({
    queryKey: ["agent-approvals", agentId, tab],
    queryFn: async () => {
      let q = supabase
        .from("agent_approval_queue")
        .select("*")
        .eq("agent_id", agentId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (tab === "pending") {
        q = q.eq("status", "pending");
      } else {
        q = q.in("status", HISTORY_STATUSES);
      }

      const { data, error } = await q;
      if (error) {
        throw error;
      }
      return data ?? [];
    },
    refetchInterval: tab === "pending" ? 10_000 : false,
  });
}
