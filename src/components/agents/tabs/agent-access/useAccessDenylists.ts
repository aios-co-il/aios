import type { Tables } from "@/integrations/supabase/types";
import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

type Setter = (s: Set<string>) => void;

/** Flip one key in a set held in state. */
export function toggleIn(set: Set<string>, setter: Setter, key: string) {
  const next = new Set(set);
  if (next.has(key)) {
    next.delete(key);
  } else {
    next.add(key);
  }
  setter(next);
}

/**
 * The agent's three denylists as editable sets (reset when the agent
 * changes), and saving them back to ai_agents.
 */
export function useAccessDenylists(
  agent: Tables<"ai_agents">,
  tenantId: string | null,
) {
  const queryClient = useQueryClient();
  const [offTools, setOffTools] = useState<Set<string>>(new Set());
  const [offSkins, setOffSkins] = useState<Set<string>>(new Set());
  const [offIntegrations, setOffIntegrations] = useState<Set<string>>(
    new Set(),
  );

  useEffect(() => {
    setOffTools(new Set(agent.disabled_tools || []));
    setOffSkins(new Set(agent.disabled_skins || []));
    setOffIntegrations(new Set(agent.disabled_integrations || []));
  }, [agent.id]);

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("ai_agents")
        .update({
          disabled_tools: Array.from(offTools),
          disabled_skins: Array.from(offSkins),
          disabled_integrations: Array.from(offIntegrations),
        })
        .eq("id", agent.id);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      toast.success("הגישות נשמרו");
      queryClient.invalidateQueries({ queryKey: ["ai-agents", tenantId] });
    },
    onError: (e) => toast.error("שמירה נכשלה: " + (e?.message || e)),
  });

  return {
    offTools,
    offSkins,
    offIntegrations,
    toggleTool: (k: string) => toggleIn(offTools, setOffTools, k),
    toggleSkin: (k: string) => toggleIn(offSkins, setOffSkins, k),
    toggleIntegration: (k: string) =>
      toggleIn(offIntegrations, setOffIntegrations, k),
    save,
  };
}
