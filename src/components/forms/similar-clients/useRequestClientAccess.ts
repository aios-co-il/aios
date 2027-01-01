import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { requireTenantId } from "@/lib/requireTenantId";
import {
  CLIENT_ACCESS_REPLY,
  type ClientAccessOutcome,
} from "@functions/_shared/client-access/outcome";
import type { NewClientDetails } from "./findSimilarClients";

/** Asks the organization's owners to assign the user to the existing client, and says what came of it. */
export function useRequestClientAccess(tenantId: string | null | undefined) {
  return useMutation({
    mutationFn: (details: NewClientDetails) =>
      requestClientAccess(requireTenantId(tenantId ?? null), details),
    onSuccess: (outcome) => {
      const show = outcome === "sent" ? toast.success : toast.info;
      show(CLIENT_ACCESS_REPLY[outcome]);
    },
    onError: (error) => {
      console.error("Client access request failed", { tenantId, error });
      toast.error("הבקשה לא נשלחה. אפשר לנסות שוב.");
    },
  });
}

/** Sends the details the user typed; the server finds the client and never names it. */
async function requestClientAccess(
  tenantId: string,
  { name, phone, email }: NewClientDetails,
): Promise<ClientAccessOutcome> {
  const { data, error } = await supabase.functions.invoke<{
    outcome: ClientAccessOutcome;
  }>("client-access-request", {
    body: { action: "request", tenant_id: tenantId, name, phone, email },
  });
  if (error || !data) {
    throw error ?? new Error("client-access-request answered nothing");
  }
  return data.outcome;
}
