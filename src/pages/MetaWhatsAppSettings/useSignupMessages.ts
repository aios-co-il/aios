import { useEffect } from "react";
import { toast } from "sonner";
import type { SignupSession } from "./signupSession";

/**
 * Listens for Meta's WA_EMBEDDED_SIGNUP window messages. It re-subscribes on
 * every render so the listener always calls the latest `finishSignup`.
 */
export function useSignupMessages(
  session: SignupSession,
  setConnecting: (connecting: boolean) => void,
  finishSignup: () => Promise<void>,
) {
  const { codeRef, tokenRef, sessionRef, completingRef, sessionTimerRef } =
    session;
  useEffect(() => {
    /** Handles one window message; only Meta's signup events count. */
    function listener(event: MessageEvent) {
      if (!event.origin.endsWith("facebook.com")) {
        return;
      }
      let parsed: unknown;
      try {
        parsed =
          typeof event.data === "string" ? JSON.parse(event.data) : event.data;
      } catch {
        return;
      }
      if (!parsed || typeof parsed !== "object") {
        return;
      }
      const payload = parsed as {
        type?: string;
        event?: string;
        data?: Record<string, unknown>;
      };
      if (payload?.type !== "WA_EMBEDDED_SIGNUP") {
        return;
      }
      if (payload.event === "CANCEL") {
        if (completingRef.current) {
          return;
        }
        if (sessionTimerRef.current) {
          window.clearTimeout(sessionTimerRef.current);
          sessionTimerRef.current = null;
        }
        codeRef.current = null;
        tokenRef.current = null;
        setConnecting(false);
        toast.info("תהליך החיבור בוטל");
        return;
      }
      if (payload.event === "ERROR") {
        if (sessionTimerRef.current) {
          window.clearTimeout(sessionTimerRef.current);
          sessionTimerRef.current = null;
        }
        codeRef.current = null;
        tokenRef.current = null;
        setConnecting(false);
        toast.error(
          String(
            payload.data?.error_message || "Meta לא הצליחה להשלים את החיבור",
          ),
        );
        return;
      }
      if (String(payload.event ?? "").startsWith("FINISH")) {
        sessionRef.current = { data: payload.data ?? {}, event: payload.event };
        if (codeRef.current || tokenRef.current) {
          void finishSignup();
        }
      }
    }
    window.addEventListener("message", listener);
    return () => window.removeEventListener("message", listener);
  });

  useEffect(
    () => () => {
      if (sessionTimerRef.current) {
        window.clearTimeout(sessionTimerRef.current);
      }
    },
    [sessionTimerRef],
  );
}
