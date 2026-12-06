// Binds a Microsoft connect to the signed-in session, through the shared
// complete step of the Google connects (_shared/google-oauth/connect-handoff.ts):
// the code is exchanged only when the signed state names the signed-in user,
// so a consent link sent to someone else can never connect their Microsoft
// account into the sender's. Microsoft adds the browser's PKCE verifier.
import {
  type CompleteRefusal,
  isCompleteRefusal,
  readCompleteRequest,
} from "../_shared/google-oauth/connect-handoff.ts";
import { CODE_VERIFIER_PATTERN } from "./graph-oauth.ts";

/** A Microsoft connect the signed-in user may complete. */
export type MicrosoftCompleteRequest = {
  code: string;
  codeVerifier: string;
  userId: string;
  tenantId: string;
};

/** The code, verifier, user and tenant for the signed-in user, or why `complete` is refused. */
export async function readMicrosoftCompleteRequest(
  stateKey: string,
  body: Record<string, unknown>,
  sessionUserId: string,
): Promise<MicrosoftCompleteRequest | CompleteRefusal> {
  const { codeVerifier } = body;
  if (
    typeof codeVerifier !== "string" ||
    !CODE_VERIFIER_PATTERN.test(codeVerifier)
  ) {
    console.warn("microsoft-auth complete: missing or invalid verifier");
    return { status: 400, error: "Missing or invalid codeVerifier" };
  }
  const request = await readCompleteRequest(body, sessionUserId, stateKey);
  if (isCompleteRefusal(request)) {
    console.warn("microsoft-auth complete refused:", request.error);
    return request;
  }
  const { userId, tenantId } = request.state;
  if (!tenantId) {
    return { status: 400, error: "This connect link has no organization" };
  }
  return { code: request.code, codeVerifier, userId, tenantId };
}

/** Whether `complete` was refused. */
export function isMicrosoftCompleteRefusal(
  result: MicrosoftCompleteRequest | CompleteRefusal,
): result is CompleteRefusal {
  return "status" in result;
}
