import type { ClientToolContext } from "../client-contracts.ts";

/**
 * Puts the person who asked on the new client's team, as opening it on the
 * screen does, so a campaigner sees the client they opened. False when they
 * have no campaigner card in the organization. The client stays when this
 * fails; the failure is logged and the tool answers assigned: false.
 */
export async function assignRequester(
  clientId: string,
  context: ClientToolContext,
): Promise<boolean> {
  const { supabase, tenantId } = context;
  try {
    const campaignerId = await requesterCampaignerId(context);
    if (!campaignerId) {
      return false;
    }
    const { error } = await supabase
      .from("client_team")
      .insert({ client_id: clientId, campaigner_id: campaignerId });
    if (error) {
      throw error;
    }
    return true;
  } catch (error) {
    console.error("[create_client] requester not assigned", {
      tenantId,
      clientId,
      error,
    });
    return false;
  }
}

/**
 * The requester's campaigner card, only when it belongs to the organization.
 * On WhatsApp only the card matched by phone counts: an unmatched caller runs
 * as the line's owner, who didn't ask.
 */
async function requesterCampaignerId(
  context: ClientToolContext,
): Promise<string | null> {
  const { supabase, tenantId, callerCampaignerId, surface } = context;
  const cardId =
    callerCampaignerId ??
    (surface === "whatsapp" ? null : await profileCampaignerId(context));
  if (!cardId) {
    return null;
  }
  const { data, error } = await supabase
    .from("campaigners")
    .select("id")
    .eq("id", cardId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data?.id ?? null;
}

async function profileCampaignerId({
  supabase,
  humanRequesterUserId,
  actorUserId,
}: ClientToolContext): Promise<string | null> {
  const userId = humanRequesterUserId ?? actorUserId;
  if (!userId) {
    return null;
  }
  // tenant-scope: one row per auth user; the card it names is checked against the tenant by the caller.
  const { data, error } = await supabase
    .from("profiles")
    .select("campaigner_id")
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data?.campaigner_id ?? null;
}
