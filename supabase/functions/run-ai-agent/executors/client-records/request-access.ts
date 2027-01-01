import {
  CLIENT_ACCESS_REPLY,
  type ClientAccessOutcome,
} from "../../../_shared/client-access/outcome.ts";
import { requestClientAccess } from "../../../_shared/client-access/request.ts";
import {
  // eslint-disable-next-line no-restricted-imports -- the context's client is narrowed to what the requester may see; request_client_access does the access checks.
  serviceClient,
  type DbClient,
} from "../../../_shared/supabase-clients.ts";
import type { ClientToolContext } from "../client-contracts.ts";

/**
 * create_client with request_assignment: asks the organization's owners to
 * assign the requester to the existing client, and opens nothing. `db` is the
 * plain service client: the tool's own is narrowed to what the requester may
 * see, and the message to the owners is about a client they may not.
 */
export async function requestAssignment(
  client: { name: string; phone?: string | null; email?: string | null },
  context: ClientToolContext,
  db: () => DbClient = serviceClient,
) {
  const { tenantId } = context;
  const userId = await requesterUserId(context);
  const outcome: ClientAccessOutcome = userId
    ? await requestClientAccess(db(), { tenantId, userId, client })
    : "not_assignable";
  return {
    created: false,
    assignment_request: outcome,
    note: CLIENT_ACCESS_REPLY[outcome],
  };
}

/**
 * The person who asks. On WhatsApp only the one matched by phone counts: an
 * unmatched caller runs as the line's owner, who didn't ask.
 */
async function requesterUserId({
  supabase,
  tenantId,
  surface,
  callerCampaignerId,
  humanRequesterUserId,
  actorUserId,
}: ClientToolContext): Promise<string | null> {
  if (surface !== "whatsapp") {
    return humanRequesterUserId ?? actorUserId ?? null;
  }
  if (!callerCampaignerId) {
    return null;
  }
  // tenant-scope: the one card matched to the caller's phone; request_client_access checks it against the tenant.
  const { data, error } = await supabase
    .from("profiles")
    .select("id")
    .eq("campaigner_id", callerCampaignerId)
    .limit(2);
  if (error) {
    throw error;
  }
  if (data.length !== 1) {
    console.warn("[create_client] no single user for the caller's card", {
      tenantId,
      callerCampaignerId,
    });
    return null;
  }
  return data[0].id;
}
