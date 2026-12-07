// Microsoft's OAuth redirect: verify the signed state and hand the code to
// the app window that started the connect, which completes it with its own
// session and PKCE verifier (complete.ts). Nothing is stored here.
import { appReturnOrigin } from "../_shared/google-oauth/app-origin.ts";
import {
  INVALID_STATE_ERROR,
  MISSING_CODE_ERROR,
} from "../_shared/google-oauth/handoff-contract.ts";
import {
  claimedStateOrigin,
  verifyOAuthState,
} from "../_shared/google-oauth/oauth-state.ts";
import { popupPage } from "../_shared/google-oauth/popup-handoff.ts";
import { microsoftOAuthConfig, microsoftStateKey } from "./graph-oauth.ts";
import {
  ADMIN_CONSENT_ERROR,
  MICROSOFT_CODE_MESSAGE,
  MICROSOFT_ERROR_MESSAGE,
  type MicrosoftPopupMessage,
} from "./handoff-contract.ts";

const FINISHING_TEXT = "מסיים את החיבור... החלון ייסגר אוטומטית.";

const FAILED_TEXT = "החיבור ל-Microsoft לא הושלם. החלון ייסגר אוטומטית.";

/** Microsoft redirects here after consent: post the code, or why there is none, to the app origin the state names. */
export async function handleCallback(url: URL): Promise<Response> {
  const rawState = url.searchParams.get("state") ?? "";
  const state = await verifyOAuthState(
    rawState,
    microsoftStateKey(microsoftOAuthConfig().clientSecret),
  );
  if (!state) {
    console.warn("microsoft-auth callback: invalid or expired state");
    return popupPage(
      {
        type: MICROSOFT_ERROR_MESSAGE,
        state: rawState,
        error: INVALID_STATE_ERROR,
      } satisfies MicrosoftPopupMessage,
      appReturnOrigin(claimedStateOrigin(rawState)),
      FAILED_TEXT,
      "Microsoft",
    );
  }
  const target = appReturnOrigin(state.origin);
  const code = url.searchParams.get("code");
  const providerError = url.searchParams.get("error");
  if (providerError || !code) {
    const description = url.searchParams.get("error_description") ?? "";
    console.warn("Microsoft consent declined:", providerError, description);
    // AADSTS65001/90094/90095: the user's organisation requires an admin to approve the app.
    const error = /AADSTS(65001|90094|90095)/.test(description)
      ? ADMIN_CONSENT_ERROR
      : (providerError ?? MISSING_CODE_ERROR);
    return popupPage(
      {
        type: MICROSOFT_ERROR_MESSAGE,
        state: rawState,
        error,
      } satisfies MicrosoftPopupMessage,
      target,
      FAILED_TEXT,
      "Microsoft",
    );
  }
  return popupPage(
    {
      type: MICROSOFT_CODE_MESSAGE,
      code,
      state: rawState,
    } satisfies MicrosoftPopupMessage,
    target,
    FINISHING_TEXT,
    "Microsoft",
  );
}
