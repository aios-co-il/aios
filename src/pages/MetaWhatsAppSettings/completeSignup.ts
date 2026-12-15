import type { QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { MetaAuthError, invokeMetaAuth } from "./metaAuth";
import type { SignupSession } from "./signupSession";

/** What finishing a signup needs from the page. */
export type CompleteSignupDeps = {
  tenantId: string | null | undefined;
  session: SignupSession;
  pin: string;
  queryClient: QueryClient;
  setShowManual: (show: boolean) => void;
  setConnecting: (connecting: boolean) => void;
};

/** Sends Meta's code or token to meta-whatsapp-auth once, then resets the attempt. */
export async function completeSignup({
  tenantId,
  session,
  pin,
  queryClient,
  setShowManual,
  setConnecting,
}: CompleteSignupDeps) {
  const { codeRef, tokenRef, sessionRef, completingRef, sessionTimerRef } =
    session;
  if (!tenantId || completingRef.current) {
    return;
  }
  if (!codeRef.current && !tokenRef.current) {
    return;
  }
  if (sessionTimerRef.current) {
    window.clearTimeout(sessionTimerRef.current);
    sessionTimerRef.current = null;
  }
  completingRef.current = true;
  try {
    const data = await invokeMetaAuth({
      action: "complete",
      tenant_id: tenantId,
      code: codeRef.current,
      access_token: tokenRef.current,
      session_info: sessionRef.current?.data ?? {},
      session_event: sessionRef.current?.event ?? "",
      redirect_uris: [
        `${window.location.origin}/`,
        window.location.origin,
        window.location.href,
      ],
      pin,
    });
    if (!data?.success) {
      throw new MetaAuthError(data?.error || "החיבור לא הושלם", data?.code);
    }
    const count = data.connections?.length ?? 1;
    toast.success(
      `${count === 1 ? "מספר WhatsApp חובר" : `${count} מספרי WhatsApp חוברו`} בהצלחה`,
    );
    if (data.warnings?.length) {
      toast.warning(
        "החיבור הושלם, אך סנכרון היסטוריה חלקי. ניתן לראות סטטוס בכרטיס החיבור.",
      );
    }
    await queryClient.invalidateQueries({
      queryKey: ["meta-whatsapp-integrations", tenantId],
    });
  } catch (error) {
    const code = error instanceof MetaAuthError ? error.code : undefined;
    if (code === "code_exchange_failed" || code === "waba_not_granted") {
      setShowManual(true);
    }
    toast.error(
      error instanceof Error ? error.message : "שגיאה בחיבור WhatsApp",
      {
        duration: 12000,
      },
    );
  } finally {
    codeRef.current = null;
    tokenRef.current = null;
    sessionRef.current = null;
    completingRef.current = false;
    setConnecting(false);
  }
}
