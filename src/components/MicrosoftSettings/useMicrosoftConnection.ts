import { useCallback, useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchMicrosoftStatus,
  MICROSOFT_STATUS_QUERY_KEY,
} from "@/lib/microsoftConnection";
import {
  createPkce,
  type MicrosoftConnectAttempt,
  microsoftConnectAttempt,
  microsoftPopupResult,
} from "@/lib/microsoftConnectPopup";
import { requireTenantId } from "@/lib/requireTenantId";

/** The user's Microsoft connection with connect (OAuth popup) and disconnect. */
export function useMicrosoftConnection(tenantId: string | null | undefined) {
  const queryClient = useQueryClient();
  const status = useQuery({
    queryKey: MICROSOFT_STATUS_QUERY_KEY,
    queryFn: fetchMicrosoftStatus,
  });

  const refreshStatus = useCallback(
    () =>
      queryClient.invalidateQueries({ queryKey: MICROSOFT_STATUS_QUERY_KEY }),
    [queryClient],
  );
  const attempt = useRef<MicrosoftConnectAttempt | null>(null);
  useOAuthPopupResult(attempt, refreshStatus);

  const connect = useMutation({
    mutationFn: async () => {
      const { codeVerifier, codeChallenge } = await createPkce();
      const { data, error } = await supabase.functions.invoke<{
        authUrl: string;
      }>("microsoft-auth", {
        body: {
          action: "init",
          tenantId: requireTenantId(tenantId),
          codeChallenge,
        },
      });
      if (error) {
        throw error;
      }
      if (!data?.authUrl) {
        throw new Error("microsoft-auth returned no authUrl");
      }
      const popup = window.open(
        data.authUrl,
        "microsoft-auth",
        "width=600,height=700",
      );
      if (!popup) {
        throw new Error("Microsoft consent popup was blocked");
      }
      attempt.current = microsoftConnectAttempt(data.authUrl, codeVerifier);
    },
    onError: (e) => {
      console.error("Microsoft connect failed", e);
      toast.error(
        e.message === "Microsoft consent popup was blocked"
          ? "החלון הקופץ נחסם. נא לאפשר חלונות קופצים ולנסות שוב."
          : "שגיאה בחיבור Microsoft",
      );
    },
  });

  const disconnect = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.functions.invoke("microsoft-auth", {
        body: { action: "disconnect" },
      });
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      refreshStatus();
      toast.success("Microsoft נותק");
    },
    onError: (e) => {
      console.error("Microsoft disconnect failed", e);
      toast.error("שגיאה בניתוק Microsoft");
    },
  });

  return { status, connect, disconnect };
}

/**
 * Listens for the popup of the current attempt and completes its code with
 * this window's session and PKCE verifier; microsoft-auth stores the tokens
 * only when the attempt was started by the signed-in user.
 */
function useOAuthPopupResult(
  attempt: { current: MicrosoftConnectAttempt | null },
  onConnected: () => void,
) {
  useEffect(() => {
    function handler(event: MessageEvent) {
      const current = attempt.current;
      const result = current ? microsoftPopupResult(event, current) : null;
      if (!current || !result) {
        return;
      }
      attempt.current = null;
      if ("errorText" in result) {
        toast.error(result.errorText);
        return;
      }
      completeConnect(result.code, current)
        .then(() => {
          onConnected();
          toast.success("Microsoft התחבר בהצלחה!");
        })
        .catch((e: unknown) => {
          console.error("Microsoft connect complete failed", e);
          toast.error("החיבור ל-Microsoft נכשל. נסו שוב.");
        });
    }
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [attempt, onConnected]);
}

/** Sends the popup's code back to microsoft-auth with this window's session and verifier. */
async function completeConnect(
  code: string,
  attempt: MicrosoftConnectAttempt,
): Promise<void> {
  const { error } = await supabase.functions.invoke("microsoft-auth", {
    body: {
      action: "complete",
      code,
      state: attempt.state,
      codeVerifier: attempt.codeVerifier,
    },
  });
  if (error) {
    throw error;
  }
}
