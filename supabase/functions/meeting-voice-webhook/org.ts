// What the bot may know about the org in a meeting: its name and its policy for unknown callers.
import type { serviceClient } from "../_shared/supabase-clients.ts";
import type { CallerPolicyRow } from "../_shared/carmen/caller-policy/policy.ts";

type Db = Pick<ReturnType<typeof serviceClient>, "from">;

/** The org's name and caller-policy rows; null when either read fails (then the bot is silent). */
export async function loadMeetingOrg(
  db: Db,
  tenantId: string,
): Promise<{ orgName: string; policyRows: Array<CallerPolicyRow> } | null> {
  const [tenant, policy] = await Promise.all([
    db.from("tenants").select("name").eq("id", tenantId).maybeSingle(),
    db
      .from("carmen_caller_policies")
      .select(
        "caller_kind, instructions, allowed_topics, forbidden_topics, may_take_message, may_book_meeting",
      )
      .eq("tenant_id", tenantId),
  ]);
  if (tenant.error || policy.error) {
    return null;
  }
  return {
    orgName: tenant.data?.name || "הארגון",
    policyRows: policy.data ?? [],
  };
}
