import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** The automation's last 50 runs, newest first, read while the panel is open. */
export function useAutomationLogs(open: boolean, automationId: string) {
  return useQuery({
    queryKey: ["automation-logs-flow", automationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("automation_logs")
        .select("*")
        .eq("automation_id", automationId)
        .order("triggered_at", { ascending: false })
        .limit(50);
      if (error) {
        throw error;
      }
      return data || [];
    },
    enabled: open && !!automationId,
  });
}
