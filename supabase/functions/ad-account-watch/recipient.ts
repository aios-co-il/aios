/** The phone a scope's messages go to. */
import { loadCarmenReportRecipients } from "../_shared/carmen-report-recipients/load.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { WatchScope } from "./scopes.ts";

/**
 * The scope's recipient, only while they manage the org the clients belong to
 * and are on the sending org's report list (not only standing in for an empty
 * one); null (and logged) otherwise, so a client's state never reaches someone
 * outside its org.
 */
export async function recipientPhone(
  db: Pick<DbClient, "from" | "rpc">,
  scope: WatchScope,
): Promise<string | null> {
  const { data: membership, error } = await db
    .from("tenant_users")
    .select("role")
    .eq("tenant_id", scope.tenant_id)
    .eq("user_id", scope.recipient_user_id)
    .in("role", ["owner", "admin"])
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new Error(`recipient membership read failed: ${error.message}`);
  }
  const report = await loadCarmenReportRecipients(db, scope.send_tenant_id);
  if (report.error) {
    throw new Error(`report recipients read failed: ${report.error}`);
  }
  const phone = report.recipients.find(
    (recipient) =>
      recipient.source === "configured" &&
      recipient.user_id === scope.recipient_user_id,
  )?.phone;
  if (!membership || !phone) {
    console.error("[ad-account-watch] recipient not allowed or unreachable", {
      scope: scope.id,
      manages_org: !!membership,
      has_phone: !!phone,
    });
    return null;
  }
  return phone;
}
