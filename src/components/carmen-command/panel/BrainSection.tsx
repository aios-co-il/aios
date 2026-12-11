import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { BrainSelector } from "@/components/agents/BrainSelector";
import { BrainConnectionsTab } from "@/components/agents/tabs/brain-connections/BrainConnectionsTab";
import LLMSettings from "@/pages/LLMSettings";
import { SubTabs } from "./SubTabs";
import type { CarmenAgent } from "./useCarmenAgent";

/** Brain connections, and Carmen's own engine with its model settings. */
export function BrainSection({
  agent,
  tenantId,
  manageKeys,
}: {
  agent: CarmenAgent;
  tenantId: string | null;
  manageKeys: () => void;
}) {
  const qc = useQueryClient();

  const updateEngine = useMutation({
    mutationFn: async (engine: string) => {
      const { error } = await supabase
        .from("ai_agents")
        .update({ engine })
        .eq("id", agent.id);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ai-agents", tenantId] });
      toast.success("המוח עודכן");
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <SubTabs
      items={[
        {
          value: "connections",
          label: "מוחות וחיבורים",
          node: <BrainConnectionsTab />,
        },
        {
          value: "internal",
          label: "המוח הפנימי של כרמן",
          node: (
            <div className="space-y-5">
              <BrainSelector
                value={agent.engine}
                onChange={(v) => updateEngine.mutate(v)}
                onManageKeys={manageKeys}
              />
              <LLMSettings embedded />
            </div>
          ),
        },
      ]}
    />
  );
}
