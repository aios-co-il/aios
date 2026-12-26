import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { carmenAvatarStyleQueryKey } from "@/hooks/useCarmenAvatarStyle";
import { carmenMinimePackQueryKey } from "@/hooks/useCarmenMinimePack";
import { carmenAgentQueryKey } from "@/lib/carmenAgentQuery";
import { COMMAND_CENTER_ACCESS_KEY } from "../../access";
import { activateAgent } from "./activateAgentApi";

/** Activates the org's main agent and refreshes every screen that showed the org without one. */
export function useActivateAgent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: activateAgent,
    onSuccess: (lookError, { name }) => {
      if (lookError) {
        console.error("Saving the new agent's look failed", lookError);
        toast.error(`${name} פעיל, אבל הדמות לא נשמרה: ${lookError}`);
      } else {
        toast.success(`${name} פעיל בארגון`);
      }
    },
    onError: (error) => {
      console.error("Activating the org's agent failed", error);
      toast.error(`הפעלת הסוכן נכשלה: ${error.message}`);
    },
    // After a failure too: someone else may have activated the agent meanwhile.
    onSettled: (_data, _error, { tenantId }) =>
      Promise.all(
        [
          ["ai-agents", tenantId],
          carmenAgentQueryKey(tenantId),
          ["carmen-active-agent-id", tenantId],
          ["brain-routes", tenantId],
          ["carmen-perm-routes", tenantId],
          [COMMAND_CENTER_ACCESS_KEY, tenantId],
          carmenAvatarStyleQueryKey(tenantId),
          carmenMinimePackQueryKey(tenantId),
        ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      ),
  });
}
