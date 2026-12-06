// The last page of a popup connect (Calendar, Gmail): it posts the code, or
// why there is none, to the app window that opened the popup, and closes.
// The app completes the code with the user's session (see connect-handoff.ts).
import { appReturnOrigin } from "./app-origin.ts";
import {
  CONNECT_CODE_MESSAGE,
  CONNECT_ERROR_MESSAGE,
  type GoogleConnectFunction,
  INVALID_STATE_ERROR,
  MISSING_CODE_ERROR,
  type PopupMessage,
} from "./handoff-contract.ts";
import {
  claimedStateOrigin,
  oauthStateSecret,
  verifyOAuthState,
} from "./oauth-state.ts";

const FINISHING_TEXT = "מסיים את החיבור... החלון ייסגר אוטומטית.";

const FAILED_TEXT = "החיבור לא הושלם. החלון ייסגר אוטומטית.";

/** Google's redirect back to a popup connect: hands the code to the app when the state is ours, else tells it why not. */
export async function popupCallbackResponse(
  provider: GoogleConnectFunction,
  url: URL,
  { requireTenant }: { requireTenant: boolean },
): Promise<Response> {
  const rawState = url.searchParams.get("state") ?? "";
  const state = await verifyOAuthState(rawState, oauthStateSecret());
  if (!state) {
    const claimed = claimedStateOrigin(rawState);
    return popupErrorPage(provider, claimed, rawState, INVALID_STATE_ERROR);
  }

  if (requireTenant && !state.tenantId) {
    return popupErrorPage(
      provider,
      state.origin,
      rawState,
      INVALID_STATE_ERROR,
    );
  }

  const code = url.searchParams.get("code");
  if (!code) {
    const error = url.searchParams.get("error") || MISSING_CODE_ERROR;
    return popupErrorPage(provider, state.origin, rawState, error);
  }

  return popupPage(
    {
      type: CONNECT_CODE_MESSAGE,
      provider,
      code,
      state: rawState,
    } satisfies PopupMessage,
    appReturnOrigin(state.origin),
    FINISHING_TEXT,
  );
}

/**
 * Posts the error code to the opener at the app origin the connect started
 * from, when it is an AIOS app origin (else APP_URL), never to any opener:
 * the state names the user and tenant.
 */
function popupErrorPage(
  provider: GoogleConnectFunction,
  origin: string | null,
  rawState: string,
  error: string,
): Response {
  return popupPage(
    {
      type: CONNECT_ERROR_MESSAGE,
      provider,
      state: rawState,
      error,
    } satisfies PopupMessage,
    appReturnOrigin(origin),
    FAILED_TEXT,
  );
}

/**
 * An HTML page that posts the message to the opener on the target origin
 * only, shows the text, and closes. microsoft-auth's callback uses it too.
 */
export function popupPage<T extends { type: string; state: string }>(
  message: T,
  target: string,
  text: string,
  title = "Google",
): Response {
  return new Response(
    `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${title}</title>
    <script>
      window.opener?.postMessage(${scriptJson(message)}, ${scriptJson(target)});
      setTimeout(() => window.close(), 1000);
    </script>
  </head>
  <body style="font-family: system-ui; text-align: center; padding: 50px;">
    <p>${text}</p>
  </body>
</html>`,
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

/** JSON safe inside an inline <script>: `<` is escaped so a value cannot close the tag. */
function scriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
