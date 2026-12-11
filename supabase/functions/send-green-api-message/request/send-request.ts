// send-green-api-message: the request body and the checks that need nothing
// but the body.
import { reply } from "../respond.ts";

export type SendRequest = {
  clientId?: string;
  leadId?: string;
  groupId?: string;
  message?: unknown;
  phoneNumber?: unknown;
  tenantId?: string;
  quotedMessageId?: unknown;
  senderUserId?: string;
  integrationId?: string;
  sendKind?: unknown;
  sendRef?: unknown;
};

/** The JSON body; a body that is not JSON throws (answered with 500). */
export async function readSendRequest(request: Request): Promise<SendRequest> {
  return await request.json();
}

/** The 400 for a body this function cannot send, else null. */
export function refuseBody(
  body: SendRequest,
  isServiceRole: boolean,
): Response | null {
  if (isServiceRole && !body.senderUserId) {
    return reply(
      { error: "senderUserId is required for service role calls" },
      400,
    );
  }
  if (!body.message) {
    return reply({ error: "Missing message" }, 400);
  }
  return null;
}
