import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { saveFlow, type SaveFlowInput } from "./saveFlow";

interface FlowMutationsInput {
  automationId: string | undefined;
  tenantId: string | null | undefined;
  isReadOnlyMirror: boolean;
  automationActive: boolean;
  setAutomationActive: (active: boolean) => void;
  /** Everything saveFlow needs besides the ids. */
  flow: () => Omit<SaveFlowInput, "automationId" | "tenantId">;
  /** Lets the next load fill the editor again. */
  onSaved: () => void;
}

/** Save and on/off switch of the flow, both limited to the active tenant. */
export function useFlowMutations(input: FlowMutationsInput) {
  const { automationId, tenantId } = input;
  const { toast } = useToast();
  const queryClient = useQueryClient();
  function failed(title: string) {
    return (err: Error) =>
      toast({ title, description: err.message, variant: "destructive" });
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!automationId || !tenantId) {
        throw new Error("Missing data");
      }
      if (input.isReadOnlyMirror) {
        throw new Error("אוטומציה זו משותפת מארגון אחר וניתנת לצפייה בלבד");
      }
      await saveFlow({ automationId, tenantId, ...input.flow() });
    },
    onSuccess: async () => {
      input.onSaved();
      for (const queryKey of [
        ["automation-flow-steps", automationId],
        ["automation", automationId],
        ["automations", tenantId],
      ]) {
        await queryClient.invalidateQueries({ queryKey });
      }
      toast({ title: "הפלוו נשמר בהצלחה!" });
    },
    onError: failed("שגיאה בשמירה"),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async (nextActive: boolean) => {
      if (!automationId || !tenantId) {
        throw new Error("Missing automation data");
      }
      const { data, error } = await supabase
        .from("automations")
        .update({ active: nextActive })
        .eq("id", automationId)
        .eq("tenant_id", tenantId)
        .select("id")
        .single();
      if (error) {
        throw error;
      }
      if (!data) {
        throw new Error("הפלוו לא נמצא בארגון הפעיל");
      }
      return nextActive;
    },
    onMutate: async (nextActive: boolean) => {
      // Optimistic UI: flip the switch immediately so the user sees feedback
      const previous = input.automationActive;
      input.setAutomationActive(nextActive);
      return { previous };
    },
    onSuccess: (_, nextActive) => {
      queryClient.invalidateQueries({ queryKey: ["automation", automationId] });
      queryClient.invalidateQueries({ queryKey: ["automations", tenantId] });
      toast({ title: nextActive ? "אוטומציה הופעלה" : "אוטומציה הושהתה" });
    },
    onError: (err: Error, _nextActive, context) => {
      // Roll back the optimistic update
      if (context?.previous !== undefined) {
        input.setAutomationActive(context.previous);
      }
      failed("שגיאה בהפעלה/השהיה")(err);
    },
  });

  return { saveMutation, toggleActiveMutation };
}
