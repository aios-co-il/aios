import {
  isCompleteRefusal,
  readCompleteRequest,
  refuseFormerMember,
} from "../../_shared/google-oauth/connect-handoff.ts";
import { userFacingMessage } from "../../_shared/google-oauth/user-facing-error.ts";
import { jsonResponse } from "../context.ts";
import { storeAdsConnection } from "../store-connection.ts";

/** Finishes a connect from the signed-in app (see connect-handoff.ts). */
export async function completeConnect(
  body: unknown,
  userId: string,
): Promise<Response> {
  const request = await readCompleteRequest(body, userId);
  if (isCompleteRefusal(request)) {
    return jsonResponse({ error: request.error }, request.status);
  }

  const { tenantId } = request.state;
  if (!tenantId) {
    return jsonResponse(
      { error: "This connect link has no organization" },
      400,
    );
  }

  // Membership lookup and storage share the catch, so a database error never reaches the browser.
  try {
    const refusal = await refuseFormerMember(tenantId, userId);
    if (refusal) {
      return jsonResponse({ error: refusal.error }, refusal.status);
    }
    await storeAdsConnection(request.code, tenantId, userId);
  } catch (error) {
    console.error("Google Ads complete failed:", error);
    return jsonResponse({ error: userFacingMessage(error) }, 500);
  }

  return jsonResponse({ success: true });
}
