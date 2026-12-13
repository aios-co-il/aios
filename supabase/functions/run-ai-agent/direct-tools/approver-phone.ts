// Where an approval notice may go: the requester's own number, only when
// they may approve the call themselves.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { canApproveRow } from "../../_shared/carmen/approvals/gate.ts";
import type { QueuedApproval } from "./queue-approval.ts";

/**
 * The requester's own WhatsApp number, only when they may approve this very
 * call themselves (canApproveRow on their roles in this tenant): the active
 * campaigner of this tenant that their profile points at. Null otherwise;
 * never a phone a report list or a fallback picks.
 */
export async function requesterPhone(
  db: DbClient,
  queued: Pick<QueuedApproval, "tenantId" | "userId" | "name">,
): Promise<string | null> {
  const roles = await db
    .from("user_roles")
    .select("role")
    .eq("user_id", queued.userId)
    .eq("tenant_id", queued.tenantId);
  if (roles.error) {
    console.warn(
      `[direct-tool] approval notify: roles: ${roles.error.message}`,
    );
    return null;
  }
  const decision = canApproveRow(
    { tool_name: queued.name, requested_by: queued.userId },
    { userId: queued.userId, roles: (roles.data ?? []).map((r) => r.role) },
  );
  if (!decision.ok) {
    return null;
  }
  const profile = await db
    .from("profiles")
    .select("campaigner_id")
    .eq("id", queued.userId)
    .maybeSingle();
  const campaignerId = profile.data?.campaigner_id;
  if (profile.error || !campaignerId) {
    return null;
  }
  const campaigner = await db
    .from("campaigners")
    .select("phone")
    .eq("id", campaignerId)
    .eq("tenant_id", queued.tenantId)
    .eq("active", true)
    .maybeSingle();
  const phone = campaigner.data?.phone?.replace(/\D/g, "") ?? "";
  return campaigner.error || !phone ? null : phone;
}
