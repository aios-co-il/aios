import { toast } from "sonner";
import {
  loadFacebookSdk,
  type FacebookLoginResponse,
  type FacebookWindow,
} from "./facebookSdk";
import type { SignupSession } from "./signupSession";
import type { MetaConfig, SignupMode } from "./types";

/** What opening Embedded Signup needs from the page. */
export type LaunchSignupDeps = {
  config: MetaConfig | undefined;
  mode: SignupMode;
  pin: string;
  session: SignupSession;
  setConnecting: (connecting: boolean) => void;
  finishSignup: () => Promise<void>;
};

/** Opens Meta's Embedded Signup dialog and completes when Meta answers. */
export async function launchSignup({
  config,
  mode,
  pin,
  session,
  setConnecting,
  finishSignup,
}: LaunchSignupDeps) {
  const { codeRef, tokenRef, sessionRef, sessionTimerRef } = session;
  if (!config) {
    return;
  }
  if (mode === "new_number" && !/^\d{6}$/.test(pin)) {
    toast.error("יש לבחור קוד PIN בן 6 ספרות עבור המספר");
    return;
  }
  setConnecting(true);
  codeRef.current = null;
  tokenRef.current = null;
  sessionRef.current = null;
  if (sessionTimerRef.current) {
    window.clearTimeout(sessionTimerRef.current);
    sessionTimerRef.current = null;
  }
  try {
    await loadFacebookSdk(config.app_id, config.graph_version);
    // featureType must always be present; Meta treats a missing key differently
    // from an empty one and can drop back to the plain Facebook login dialog.
    const extras: Record<string, unknown> = {
      setup: {},
      featureType:
        mode === "coexistence" ? "whatsapp_business_app_onboarding" : "",
      sessionInfoVersion: "3",
    };
    const sdk = (window as FacebookWindow).FB;
    if (!sdk) {
      throw new Error("Meta SDK לא נטען");
    }
    sdk.login(
      (response: FacebookLoginResponse) => {
        const auth = response?.authResponse;
        // Depending on the configuration, Embedded Signup returns either an
        // authorization code or a short-lived user token. Accept either one.
        const returnedCode =
          auth?.code && !auth.code.startsWith("cb=") ? auth.code : null;
        const returnedToken = auth?.accessToken ?? null;
        if (!returnedCode && !returnedToken) {
          setConnecting(false);
          toast.error(
            "Meta לא החזירה הרשאה. נסו שוב ואשרו את חשבון ה-WhatsApp בתהליך.",
          );
          return;
        }
        codeRef.current = returnedCode;
        tokenRef.current = returnedToken;
        // Meta only emits the WA_EMBEDDED_SIGNUP session message for full
        // WhatsApp flows. Give it a brief moment, then complete regardless so
        // the screen can never wait forever for a message that never arrives.
        if (sessionRef.current) {
          void finishSignup();
          return;
        }
        sessionTimerRef.current = window.setTimeout(() => {
          void finishSignup();
        }, 2000);
      },
      {
        // Only the parameters Meta documents for Embedded Signup may be sent.
        // Anything else makes the dialog fall back to plain Facebook Login,
        // which returns a code this app cannot exchange.
        config_id: config.configuration_id,
        response_type: "code",
        override_default_response_type: true,
        extras,
      },
    );
  } catch (error) {
    setConnecting(false);
    toast.error(
      error instanceof Error ? error.message : "לא ניתן לפתוח את Meta",
    );
  }
}
