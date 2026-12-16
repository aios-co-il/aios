import { pickObj } from "../payload/pick-obj.ts";
import type { ManusPayload } from "../payload/types.ts";
import type { Contact } from "../turn/contact.ts";
import type { ManusLine } from "../turn/context.ts";

/** The group's chat id, from the first field that names a group. */
export function groupChatIdOf(payload: ManusPayload, contact: Contact): string {
  // Prefer explicit group fields. `from` is often the sender's personal phone in groups,
  // and `to` may be empty — in which case we must fall back to chatId/groupId from the payload.
  const groupIdRaw = String(payload.groupId || "");
  const groupChatId = contact.fromRaw.endsWith("@g.us")
    ? contact.fromRaw
    : contact.toRaw.endsWith("@g.us")
      ? contact.toRaw
      : contact.chatIdRaw.endsWith("@g.us")
        ? contact.chatIdRaw
        : groupIdRaw.endsWith("@g.us")
          ? groupIdRaw
          : contact.chatIdRaw || groupIdRaw || contact.toRaw;
  return groupChatId;
}

/** The tenant that owns the group: another tenant's registration wins unless this line's Carmen runs open-member groups. */
export async function groupTenantOf(
  { supabase, tenantId }: ManusLine,
  groupChatId: string,
): Promise<string> {
  // Per-group tenant routing (shared bot): a single WhatsApp bot may sit in groups
  // that belong to DIFFERENT organizations. Resolve the owning tenant from the
  // group's chat id so Carmen answers for the right org (and scopes to its clients).
  // Falls back to the bot's own tenant when the group isn't registered.
  let groupTenantId = tenantId;
  try {
    const { data: wgRows } = await supabase
      .from("whatsapp_groups")
      .select("tenant_id")
      .eq("group_chat_id", groupChatId)
      .limit(10);
    const rows = wgRows || [];
    const ownRegistered = rows.some(
      (r: { tenant_id: string }) => r.tenant_id === tenantId,
    );
    if (!ownRegistered && rows.length > 0) {
      // The bot's own tenant has no whatsapp_groups claim here. A group is
      // often registered under ANOTHER tenant just because the operator's
      // green_api phone synced it (e.g. "דוד ואנה DMM" under MC) — that must
      // NOT steal events from a Carmen whose own tenant runs in
      // open-member-groups mode, where membership itself is the claim.
      // Route to the registered tenant only in the legacy shared-bot case.
      const { data: ownSteps } = await supabase
        .from("automation_flow_steps")
        .select("configuration")
        .eq("tenant_id", tenantId)
        .eq("step_type", "trigger")
        .eq("action_type", "carmen_whatsapp_session")
        .limit(10);
      const ownHasOpenMode = (ownSteps || []).some(
        (s: { configuration: unknown }) =>
          pickObj(s.configuration)?.carmen_open_member_groups === true,
      );
      if (!ownHasOpenMode) {
        groupTenantId = rows[0].tenant_id as string;
      }
    }
  } catch {
    /* fall back to bot tenant */
  }
  if (groupTenantId !== tenantId) {
    console.log("[manus-wa group] routed by group → tenant", {
      groupChatId,
      botTenant: tenantId,
      groupTenant: groupTenantId,
    });
  }
  return groupTenantId;
}
