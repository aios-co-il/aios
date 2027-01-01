import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { invalidateClientCrmTablesQueries } from "@/lib/reportQueryCache";

/** The edge function's own error text when it sent one, else the generic one. */
async function errorMessage(error: {
  message: string;
  context?: { json: () => Promise<unknown> };
}): Promise<string> {
  let message = error.message;
  try {
    const details = await error.context?.json();
    if (
      details &&
      typeof details === "object" &&
      "error" in details &&
      details.error
    ) {
      message = String(details.error);
    }
  } catch {
    /* keep generic message */
  }
  return message;
}

/** Links the table to a client (or unlinks it with null) and refreshes the table lists. */
export function useLinkTableMutation({
  tableId,
  tenantId,
  currentClientId,
  onDone,
}: {
  tableId: string;
  tenantId: string;
  currentClientId: string | null;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (clientId: string | null) => {
      // Via the crm-tables edge function: campaigners can link/unlink within
      // their agency/client scope even without a direct RLS UPDATE policy.
      const { error } = await supabase.functions.invoke("crm-tables", {
        method: "PATCH",
        body: { table_id: tableId, client_id: clientId },
      });
      if (error) {
        throw new Error(await errorMessage(error));
      }
    },
    onSuccess: (_data, clientId) => {
      toast.success("הטבלה שויכה ללקוח בהצלחה");
      queryClient.invalidateQueries({ queryKey: ["crm-table", tenantId] });
      queryClient.invalidateQueries({ queryKey: ["crm-tables", tenantId] });
      queryClient.invalidateQueries({
        queryKey: ["client-dashboard-tables", tenantId],
      });
      invalidateClientCrmTablesQueries(
        queryClient,
        tenantId,
        clientId || currentClientId || null,
      );
      onDone();
    },
    onError: (e: Error) => {
      toast.error("שגיאה בשיוך: " + e.message);
    },
  });
}
