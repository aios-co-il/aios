import type { DbClient } from "../../supabase-clients.ts";
import type { Tables } from "../../database.types.ts";
import {
  filterPolicyGroupsToManus,
  mergeCarmenScopeConfig,
} from "../../carmen-access-policy.ts";

/**
 * The tenant's Carmen access policy for this agent and its approved Manus groups.
 */
export async function loadCarmenAccessContext(
  supabase: DbClient,
  tenantId: string,
  agentId: string | null,
): Promise<{
  policy: Tables<"carmen_access_policies"> | null;
  groupChatIds: Array<string>;
  mergedScope: ReturnType<typeof mergeCarmenScopeConfig> | null;
}> {
  if (!agentId) {
    return { policy: null, groupChatIds: [], mergedScope: null };
  }
  const { data: policy } = await supabase
    .from("carmen_access_policies")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("agent_id", agentId)
    .maybeSingle();
  let groupChatIds: Array<string> = [];
  if (policy?.allowed_group_ids?.length) {
    const manusGroupIds = await filterPolicyGroupsToManus(
      supabase,
      tenantId,
      policy.allowed_group_ids,
    );
    if (manusGroupIds.length > 0) {
      const { data: groups } = await supabase
        .from("whatsapp_groups")
        .select("group_chat_id")
        .in("id", manusGroupIds);
      groupChatIds = (groups || []).map((g) => g.group_chat_id).filter(Boolean);
    }
  }
  return { policy, groupChatIds, mergedScope: null };
}
