import { isRecord } from "../_shared/is-record.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

/**
 * The group's chat id. `from` is often the sender's personal phone in groups, and `to` may be
 * empty, so any `@g.us` id wins before the payload's chatId and groupId are taken as they are.
 */
export function pickGroupChatId(
  raw: { fromRaw: string; toRaw: string; chatIdRaw: string },
  payload: { groupId?: unknown },
): string {
  const groupIdRaw = String(payload.groupId || "");
  const candidates = [raw.fromRaw, raw.toRaw, raw.chatIdRaw, groupIdRaw];
  return (
    candidates.find((id) => id.endsWith("@g.us")) ||
    raw.chatIdRaw ||
    groupIdRaw ||
    raw.toRaw
  );
}

/**
 * The org a group message belongs to. One WhatsApp bot may sit in groups of DIFFERENT orgs,
 * so Carmen answers for the org that registered the group (and the org's keys pay for its
 * voice notes). An unregistered group stays with the bot's own org. Null when a read failed.
 */
export async function resolveGroupTenant(
  sb: Pick<DbClient, "from">,
  tenantId: string,
  groupChatId: string,
): Promise<string | null> {
  // tenant-scope: the group's org is what this read finds out; only org ids come back.
  const { data: rows, error } = await sb
    .from("whatsapp_groups")
    .select("tenant_id")
    .eq("group_chat_id", groupChatId)
    .limit(10);
  if (error) {
    return unknownOrg(groupChatId, error.message);
  }
  if (!rows?.length || rows.some((row) => row.tenant_id === tenantId)) {
    return tenantId;
  }

  // The bot's own org has no claim here. A group is often registered under ANOTHER org just
  // because the operator's green_api phone synced it: that must NOT steal events from a
  // Carmen whose own org runs in open-member-groups mode, where membership is the claim.
  const { data: steps, error: stepsError } = await sb
    .from("automation_flow_steps")
    .select("configuration")
    .eq("tenant_id", tenantId)
    .eq("step_type", "trigger")
    .eq("action_type", "carmen_whatsapp_session")
    .limit(10);
  if (stepsError) {
    return unknownOrg(groupChatId, stepsError.message);
  }
  if (steps?.some((step) => isOpenMemberMode(step.configuration))) {
    return tenantId;
  }
  const groupTenant = rows[0].tenant_id;
  console.log("[manus-wa group] routed by group → tenant", {
    groupChatId,
    botTenant: tenantId,
    groupTenant,
  });
  return groupTenant;
}

function isOpenMemberMode(configuration: unknown): boolean {
  return (
    isRecord(configuration) && configuration.carmen_open_member_groups === true
  );
}

function unknownOrg(groupChatId: string, error: string): null {
  console.error("[manus-wa group] org lookup failed", { groupChatId, error });
  return null;
}
