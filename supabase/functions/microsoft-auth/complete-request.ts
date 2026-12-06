// Binds a Microsoft connect to the signed-in session. Microsoft's redirect
// reaches the callback without an AIOS session, so the callback only hands
// the code to the app window that started the connect; the app, signed in,
// sends it back to `complete` with its PKCE verifier. The code is exchanged
// only when the state names that same user, so a consent link sent to
// someone else can never connect their Microsoft account into the sender's.
import { CODE_VERIFIER_PATTERN } from "./graph-oauth.ts";
import { type OAuthState, verifyState } from "./oauth-state.ts";

/** A connect the signed-in user may complete. */
export type CompleteRequest = {
  code: string;
  codeVerifier: string;
  state: OAuthState;
};

/** Why `complete` is refused, with the status to answer. */
export type CompleteRefusal = { status: 400 | 403; error: string };

/** The code, verifier and verified state for the signed-in user, or why `complete` is refused. */
export async function readCompleteRequest(
  secret: string,
  body: Record<string, unknown>,
  sessionUserId: string,
): Promise<CompleteRequest | CompleteRefusal> {
  const { code, state, codeVerifier } = body;
  if (
    typeof code !== "string" ||
    !code ||
    typeof state !== "string" ||
    typeof codeVerifier !== "string" ||
    !CODE_VERIFIER_PATTERN.test(codeVerifier)
  ) {
    console.warn("microsoft-auth complete: missing code, state or verifier");
    return { status: 400, error: "Missing code, state or verifier" };
  }
  const verified = await verifyState(secret, state);
  if (!verified) {
    console.warn("microsoft-auth complete: invalid or expired state");
    return { status: 400, error: "This connect link is invalid or expired" };
  }
  if (verified.userId !== sessionUserId) {
    console.warn("microsoft-auth complete: state names another user");
    return { status: 403, error: "This connect was started by another user" };
  }
  return { code, codeVerifier, state: verified };
}

/** Whether `complete` was refused. */
export function isCompleteRefusal(
  result: CompleteRequest | CompleteRefusal,
): result is CompleteRefusal {
  return "status" in result;
}
