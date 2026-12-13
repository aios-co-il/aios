import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { TestTriggerConfig } from "./types";

const FACEBOOK_TRIGGERS = ["inbound_webhook_lead", "lead_created"];

function hasTrigger(
  types: Array<string>,
  automationType: string | null | undefined,
  stepType: string | null | undefined,
) {
  return types.includes(automationType ?? "") || types.includes(stepType ?? "");
}

/** The automation and its trigger step: what kind of test the dialog offers. */
export function useFlowTrigger(automationId: string, open: boolean) {
  const { data: automation } = useQuery({
    queryKey: ["automation-for-test", automationId],
    queryFn: async () => {
      if (!automationId) {
        return null;
      }
      const { data, error } = await supabase
        .from("automations")
        .select("*")
        .eq("id", automationId)
        .single();
      if (error) {
        throw error;
      }
      return data;
    },
    enabled: open && !!automationId,
  });

  const { data: triggerStep } = useQuery({
    queryKey: ["automation-trigger-step", automationId],
    queryFn: async () => {
      if (!automationId) {
        return null;
      }
      const { data, error } = await supabase
        .from("automation_flow_steps")
        .select("*")
        .eq("automation_id", automationId)
        .eq("step_type", "trigger")
        .limit(1)
        .maybeSingle();
      if (error) {
        throw error;
      }
      return data;
    },
    enabled: open && !!automationId,
  });

  const automationType = automation?.trigger_type;
  const stepType = triggerStep?.action_type;
  return {
    isWhatsAppTrigger: hasTrigger(
      ["whatsapp_message_received"],
      automationType,
      stepType,
    ),
    isFacebookTrigger: hasTrigger(FACEBOOK_TRIGGERS, automationType, stepType),
    triggerConfig: (triggerStep?.configuration ||
      automation?.configuration ||
      {}) as TestTriggerConfig,
  };
}
