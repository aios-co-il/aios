import {
  ADMIN_CONSENT_ERROR,
  MICROSOFT_CODE_MESSAGE,
  MICROSOFT_ERROR_MESSAGE,
} from "@functions/microsoft-auth/handoff-contract.ts";

/** One connect attempt: the PKCE verifier only this window holds, and what the popup's message must match. */
export type MicrosoftConnectAttempt = {
  codeVerifier: string;
  /** The state this attempt sent to Microsoft. */
  state: string | null;
  /** The origin of microsoft-auth's callback page, the only origin its message may come from. */
  callbackOrigin: string | null;
};

/** What the popup reported for an attempt: the code to complete, or the Hebrew text of why there is none. */
export type MicrosoftPopupResult = { code: string } | { errorText: string };

/** A fresh PKCE verifier and its S256 challenge (RFC 7636). */
export async function createPkce(): Promise<{
  codeVerifier: string;
  codeChallenge: string;
}> {
  const codeVerifier = base64Url(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(codeVerifier),
  );
  return { codeVerifier, codeChallenge: base64Url(new Uint8Array(digest)) };
}

/** The attempt for the consent URL microsoft-auth returned. */
export function microsoftConnectAttempt(
  authUrl: string,
  codeVerifier: string,
): MicrosoftConnectAttempt {
  const params = new URL(authUrl).searchParams;
  const redirectUri = params.get("redirect_uri");
  return {
    codeVerifier,
    state: params.get("state"),
    callbackOrigin: redirectUri ? new URL(redirectUri).origin : null,
  };
}

/** The popup's result for this attempt, or null when the message is not from its callback or carries another state. */
export function microsoftPopupResult(
  event: MessageEvent,
  attempt: MicrosoftConnectAttempt,
): MicrosoftPopupResult | null {
  const data: unknown = event.data;
  if (
    !attempt.callbackOrigin ||
    event.origin !== attempt.callbackOrigin ||
    typeof data !== "object" ||
    data === null ||
    !("state" in data) ||
    data.state !== attempt.state
  ) {
    return null;
  }
  if (
    "type" in data &&
    data.type === MICROSOFT_CODE_MESSAGE &&
    "code" in data &&
    typeof data.code === "string"
  ) {
    return { code: data.code };
  }
  if ("type" in data && data.type === MICROSOFT_ERROR_MESSAGE) {
    const error = "error" in data ? data.error : null;
    return {
      errorText:
        error === ADMIN_CONSENT_ERROR
          ? "הארגון שלכם דורש אישור מנהל מערכת ב-Microsoft 365 לפני החיבור."
          : "החיבור ל-Microsoft לא הושלם",
    };
  }
  return null;
}

function base64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) {
    bin += String.fromCharCode(b);
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
