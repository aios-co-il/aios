import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { callSerpApiAuth, writeSerpApiAuth } from "./serpApiAuth";

/** The DataForSEO account details serpapi-auth reports. */
export interface SerpApiAccount {
  login?: string;
  balance?: number;
  currency?: string;
  provider?: string;
  plan?: string;
  this_month_searches?: number;
  searches_per_month?: number;
}

/** Connection status, account details, connect and disconnect. */
export function useSerpApiConnection(onConnected: () => void) {
  const queryClient = useQueryClient();
  const { tenantId } = useCurrentTenant();

  const { data: status, isLoading: statusLoading } = useQuery({
    queryKey: ["dataforseo-status"],
    queryFn: async () => {
      const response = await callSerpApiAuth("status");
      return response.ok ? response.json() : { connected: false };
    },
  });
  const { data: accountInfo, refetch: refetchAccount } = useQuery({
    queryKey: ["dataforseo-account"],
    queryFn: async (): Promise<SerpApiAccount | null> => {
      const response = await callSerpApiAuth("account");
      return response.ok ? response.json() : null;
    },
    // Undefined while status loads, which leaves the query enabled.
    enabled: status?.connected,
  });

  /** Refresh every status the connection feeds. */
  function invalidate() {
    for (const key of [
      "dataforseo-status",
      "dataforseo-account",
      "serpapi-status",
    ]) {
      queryClient.invalidateQueries({ queryKey: [key, tenantId] });
    }
  }

  const connect = useMutation({
    mutationFn: (credentials: { email: string; password: string }) =>
      writeSerpApiAuth("connect", "Connection failed", credentials),
    onSuccess: (data) => {
      toast.success(`DataForSEO מחובר בהצלחה! יתרה: $${data.balance}`);
      onConnected();
      invalidate();
    },
    onError: (error: Error) => {
      toast.error(error.message || "שגיאה בחיבור");
    },
  });
  const disconnect = useMutation({
    mutationFn: () => writeSerpApiAuth("disconnect", "Disconnection failed"),
    onSuccess: () => {
      toast.success("DataForSEO נותק");
      invalidate();
    },
    onError: (error: Error) => {
      toast.error(error.message || "שגיאה בניתוק");
    },
  });

  return {
    status,
    statusLoading,
    accountInfo,
    refetchAccount,
    connect,
    disconnect,
  };
}

export type SerpApiConnection = ReturnType<typeof useSerpApiConnection>;
