import { resolveCarmenSenderForTenant } from "../../carmen-sender/resolve-sender.ts";

/** The Carmen line a task notification is sent from. */
export type TaskSender = {
  tenantId: string;
  carmenStep: any;
  integration: any;
};

/**
 * The first candidate tenant with an active Carmen flow and a sending line,
 * or, when none has one, the reason the notification tenant (else the last
 * candidate) gave.
 */
export async function resolveTaskSender(
  supabase: any,
  candidateTenantIds: Array<string>,
  notificationTenantId: string,
): Promise<{ sender: TaskSender } | { reason: string | null }> {
  const senderReasons = new Map<string, string>();
  for (const candidateTenantId of candidateTenantIds) {
    const resolved = await resolveCarmenSenderForTenant(
      supabase,
      candidateTenantId,
    );
    if (resolved.carmenStep && resolved.integration?.user_id) {
      return {
        sender: {
          tenantId: candidateTenantId,
          carmenStep: resolved.carmenStep,
          integration: resolved.integration,
        },
      };
    }
    if (resolved.reason) {
      senderReasons.set(candidateTenantId, resolved.reason);
    }
  }
  return {
    reason:
      senderReasons.get(notificationTenantId) ||
      [...senderReasons.values()].pop() ||
      null,
  };
}

/** The slug of the tenant whose board the notification links to, if any. */
export async function readLinkTenantSlug(
  supabase: any,
  linkTenantId: string | null,
): Promise<string | null> {
  if (!linkTenantId) {
    return null;
  }
  const { data: linkTenant, error: linkTenantError } = await supabase
    .from("tenants")
    .select("slug")
    .eq("id", linkTenantId)
    .maybeSingle();
  if (linkTenantError) {
    throw linkTenantError;
  }
  return linkTenant?.slug || null;
}
