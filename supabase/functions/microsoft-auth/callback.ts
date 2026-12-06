// Microsoft's OAuth redirect: verify the signed state and hand the code to
// the app window that started the connect, which completes it with its own
// session and PKCE verifier (complete.ts). Nothing is stored here.
import { appReturnOrigin } from "../_shared/google-oauth/app-origin.ts";
import { microsoftOAuthConfig } from "./graph-oauth.ts";
import {
  ADMIN_CONSENT_ERROR,
  INVALID_STATE_ERROR,
  MICROSOFT_CODE_MESSAGE,
  MICROSOFT_ERROR_MESSAGE,
  type MicrosoftPopupMessage,
} from "./handoff-contract.ts";
import { verifyState } from "./oauth-state.ts";

const FINISHING_TEXT = "מסיים את החיבור... החלון ייסגר אוטומטית.";

const FAILED_TEXT = "החיבור ל-Microsoft לא הושלם. החלון ייסגר אוטומטית.";

/** Microsoft redirects here after consent: post the code, or why there is none, to the app origin the state names. */
export async function handleCallback(url: URL): Promise<Response> {
  const rawState = url.searchParams.get("state") ?? "";
  const state = await verifyState(
    microsoftOAuthConfig().clientSecret,
    rawState,
  );
  if (!state) {
    console.warn("microsoft-auth callback: invalid or expired state");
    return popupPage(
      {
        type: MICROSOFT_ERROR_MESSAGE,
        state: rawState,
        error: INVALID_STATE_ERROR,
      },
      appReturnOrigin(null),
      FAILED_TEXT,
    );
  }
  const target = appReturnOrigin(state.origin);
  const code = url.searchParams.get("code");
  const providerError = url.searchParams.get("error");
  if (providerError || !code) {
    const description = url.searchParams.get("error_description") ?? "";
    // Organisations that block user consent answer with an admin-consent error.
    console.warn("Microsoft consent declined:", providerError, description);
    // AADSTS65001/90094/90095: the user's organisation requires an admin to approve the app.
    const error = /AADSTS(65001|90094|90095)/.test(description)
      ? ADMIN_CONSENT_ERROR
      : (providerError ?? "missing_code");
    return popupPage(
      { type: MICROSOFT_ERROR_MESSAGE, state: rawState, error },
      target,
      FAILED_TEXT,
    );
  }
  return popupPage(
    { type: MICROSOFT_CODE_MESSAGE, code, state: rawState },
    target,
    FINISHING_TEXT,
  );
}

/** A page that posts the message to the opener on the app origin only, shows the text, and closes. */
function popupPage(
  message: MicrosoftPopupMessage,
  target: string,
  text: string,
): Response {
  const html = `<!DOCTYPE html>
<html dir="rtl">
  <head>
    <meta charset="utf-8" />
    <title>Microsoft</title>
    <script>
      window.opener?.postMessage(${scriptJson(message)}, ${scriptJson(target)});
      setTimeout(() => window.close(), 1000);
    </script>
  </head>
  <body style="font-family: system-ui; text-align: center; padding: 50px;">
    <p>${text}</p>
  </body>
</html>`;
  return new Response(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

/** JSON safe inside an inline <script>: `<` is escaped so a value cannot close the tag. */
function scriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
