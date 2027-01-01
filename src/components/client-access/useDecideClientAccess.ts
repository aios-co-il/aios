import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { clientAccessKey } from "./useClientAccessRequests";

type Decision = { requestId: string; approve: boolean };

/** Approves or rejects a request; the server checks who may and tells the requester. */
export function useDecideClientAccess(tenantId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: decide,
    onSuccess: (decided, { approve }) => {
      if (!decided) {
        toast.info("הבקשה כבר טופלה");
      } else {
        toast.success(approve ? "הבקשה אושרה והשיוך נוסף" : "הבקשה נדחתה");
      }
    },
    onError: (error, { requestId }) => {
      console.error("Client access decision failed", { requestId, error });
      toast.error(
        error instanceof FunctionsHttpError && error.context.status === 403
          ? "רק בעל הארגון או מנהל מערכת יכול להחליט על הבקשה"
          : "ההחלטה לא נשמרה. אפשר לנסות שוב.",
      );
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: clientAccessKey(tenantId) }),
  });
}

/** False when someone else had already decided. */
async function decide({ requestId, approve }: Decision): Promise<boolean> {
  const { data, error } = await supabase.functions.invoke<{
    decided: boolean;
  }>("client-access-request", {
    body: { action: "decide", request_id: requestId, approve },
  });
  if (error || !data) {
    throw error ?? new Error("client-access-request answered nothing");
  }
  return data.decided;
}
