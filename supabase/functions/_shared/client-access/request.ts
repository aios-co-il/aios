import type { DbClient } from "../supabase-clients.ts";
import { notifyOwners } from "./notify.ts";
import { asClientAccessOutcome, type ClientAccessOutcome } from "./outcome.ts";

export type ClientAccessAsk = {
  tenantId: string;
  /** The person who asks, as the caller authenticated them. */
  userId: string;
  client: { name: string; phone?: string | null; email?: string | null };
};

/**
 * Asks the organization's owners to assign the person to the existing client
 * they may not see. Takes the service-role client; the database checks that
 * the person belongs to the organization and finds the client itself.
 */
export async function requestClientAccess(
  db: DbClient,
  { tenantId, userId, client }: ClientAccessAsk,
  fetchImpl: typeof fetch = fetch,
): Promise<ClientAccessOutcome> {
  const { data, error } = await db
    .rpc("request_client_access", {
      p_tenant_id: tenantId,
      p_user_id: userId,
      p_name: client.name,
      p_phone: client.phone || undefined,
      p_email: client.email || undefined,
    })
    .single();
  if (error) {
    throw error;
  }
  const outcome = asClientAccessOutcome(data.outcome);
  if (outcome === "sent") {
    await notifyOwners(db, data.request_ids, fetchImpl);
  }
  return outcome;
}
