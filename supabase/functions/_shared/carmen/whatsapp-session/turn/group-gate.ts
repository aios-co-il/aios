import { DEFAULT_GROUP_REPLY_LEVEL } from "../../group-reply-level.ts";
import { loadGroupReplyLevel } from "../../load-group-reply-level.ts";
import { groupMessageInvokesCarmen } from "../group-invocation.ts";
import { resolveTriggerKeywords } from "../trigger-keywords.ts";
import type { GroupFacts, ScopedTurn, TurnStop } from "./contracts.ts";

/** A turn that stays silent in its group with this result. */
const SILENT: TurnStop = { stop: { handled: true, outcome: "active" } };

/**
 * GROUP SAFETY GATE: a blocked group must stay completely silent regardless
 * of provider, automation scope, or an already-warm Carmen session. Green API
 * checks this before calling us, but Manus reaches the shared handler directly,
 * so the shared layer is the only reliable enforcement point.
 */
export async function gateGroup(
  turn: ScopedTurn,
): Promise<TurnStop | GroupFacts> {
  const { ctx, supabase, chatId, cfg, personaTrigger, mergedScope } = turn;
  const { tenantId, messageText, sourceChannel } = ctx;
  if (!ctx.isGroup) {
    return { groupRowId: null, groupLevel: DEFAULT_GROUP_REPLY_LEVEL };
  }

  const { data: groupRows, error: groupLookupError } = await supabase
    .from("whatsapp_groups")
    .select("id, is_blocked")
    .eq("tenant_id", tenantId)
    .eq("group_chat_id", chatId)
    .limit(10);
  if (groupLookupError) {
    console.error("[carmen] Group safety lookup failed; staying silent", {
      tenantId,
      chatId,
      error: groupLookupError.message,
    });
    return SILENT;
  }
  if ((groupRows || []).some((row) => row.is_blocked === true)) {
    console.log("[carmen] Group is blocked; staying silent", {
      tenantId,
      chatId,
    });
    return SILENT;
  }

  // A group is an authorized Carmen surface only after it is registered once
  // in this tenant. Client contacts are additionally restricted below to the
  // active client linked to the group; approved staff can also use registered
  // internal team groups such as "DMM דוד ואנה".
  const groupIds = (groupRows || []).map((row) => row.id).filter(Boolean);
  if (groupIds.length !== 1) {
    return {
      stop: { handled: false, reason: "group_not_uniquely_registered" },
    };
  }
  const groupRowId = groupIds[0];
  // The group's reply level (AIO-349): at automations_only Carmen never
  // talks there, while its messages are still stored and automations run.
  const groupLevel = await loadGroupReplyLevel(supabase, {
    tenantId,
    groupId: groupRowId,
  });
  if (groupLevel === "automations_only") {
    console.log("[carmen] group answers automations only; staying silent", {
      tenantId,
      chatId,
    });
    return SILENT;
  }

  // Every group turn requires a fresh, explicit address to Carmen. A warm
  // session must never make her listen to the group's ordinary conversation.
  // Keep this before identity handling so an unrelated message from an unknown
  // participant cannot trigger an identification prompt either.
  if (
    mergedScope.requireDirectAddress &&
    !groupMessageInvokesCarmen(
      messageText,
      resolveTriggerKeywords(cfg, personaTrigger),
    )
  ) {
    return { stop: { handled: false, reason: "group_not_addressed" } };
  }

  // Before identity, so a group that was never opted in gets no reply at all.
  if (!turn.groupScope?.allowed) {
    console.log("[carmen] group not opted in; staying silent", {
      tenantId,
      chatId,
      scopeMode: mergedScope.scopeMode,
      sourceChannel,
    });
    return {
      stop: { handled: false, reason: "group_requires_explicit_scope" },
    };
  }
  return { groupRowId, groupLevel };
}
