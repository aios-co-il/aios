// Shared Carmen WhatsApp session handler used by both green-api-webhook and manus-wa-webhook.
// Encapsulates: trigger keyword detection, session lifecycle, agent invocation, and
// optional filtering by a configured integration (carmen_integration_id).
//
// Replies go out through the Carmen automation's send step (sendCarmenReplyViaActionStep).
// Session identity is the WhatsApp chat JID (see carmen-session-identity.ts): one
// group / one private chat = one session. Phone is last-speaker metadata only.

import type {
  CarmenContext,
  CarmenHandleResult,
  CarmenSessionRow,
} from "./carmen/whatsapp-session/contracts.ts";
import {
  originChatsMatch,
  requireOriginChatId,
  type CarmenWaNotify,
} from "./carmen-session-identity.ts";
import type { DbClient } from "./supabase-clients.ts";
import { linePersonaSource } from "./carmen/whatsapp-session/line-persona.ts";
import { loadPersona } from "./carmen/persona-runtime.ts";
import {
  CARMEN_NAME_VARIANT_RE,
  invokingCallWord,
  loadPersonaTrigger,
  messageHasTrigger,
  resolveTriggerKeywords,
  withoutInvokingCallWord,
} from "./carmen/whatsapp-session/trigger-keywords.ts";
import { findCarmenSessionAutomation } from "./carmen/whatsapp-session/session-automation.ts";
import { whereConnectionUser } from "./carmen/connection-user-scope.ts";
import {
  buildCarmenAutomationContext,
  secondaryCarmenGate,
} from "./carmen-connection-role.ts";
import {
  CARMEN_SESSION_IDLE_MINUTES_DEFAULT,
  findActiveCarmenSession,
} from "./carmen/whatsapp-session/active-session.ts";
import { findCarmenAgent } from "./carmen/whatsapp-session/find-carmen-agent.ts";
import { loadCarmenAccessContext } from "./carmen/whatsapp-session/access-context.ts";
import { mergeCarmenScopeConfig } from "./carmen-access-policy.ts";
import { isValidCarmenScopeMode } from "./carmen-config.ts";
import { groupScopeGate } from "./carmen/group-scope.ts";
import {
  DEFAULT_GROUP_REPLY_LEVEL,
  type GroupReplyLevel,
} from "./carmen/group-reply-level.ts";
import { loadGroupReplyLevel } from "./carmen/load-group-reply-level.ts";
import { groupMessageInvokesCarmen } from "./carmen/whatsapp-session/group-invocation.ts";
import { sendCarmenReplyViaActionStep } from "./carmen/whatsapp-session/reply-send.ts";
import {
  CLIENT_INTAKE_REPLY_HE,
  findGroupClientAuthor,
  forwardClientRequest,
} from "./carmen/client-intake.ts";
import { sendStaffAlert } from "./staff-alert/send.ts";
import { buildGroupSenderContextNote } from "./carmen-group-sender.ts";
import { resolveCarmenGroupIdentity } from "./carmen/group-identity.ts";
import {
  clientGroupAudienceNote,
  findGroupClientName,
} from "./carmen/client-group-audience.ts";
import { buildObservedGroupMembersNote } from "./carmen-observe-group-member.ts";
import {
  loadGroupAgencyVoice,
  loadRelationshipNote,
} from "./carmen-group-verification.ts";
import {
  isShortAck,
  messageRequestsEnd,
} from "./carmen/whatsapp-session/session-end.ts";
import {
  looksLikeInstructionReport,
  looksLikeMetaInstruction,
} from "./carmen/whatsapp-session/history-filter.ts";
import {
  buildCarmenMergedHistory,
  lastAssistantReply,
  sessionHistoryEntries,
  type SessionTurn,
} from "./carmen-session-history.ts";
import {
  DUAL_CARMEN_SKIP,
  buildDualCarmenNote,
  findDualCarmenClaims,
} from "./carmen/whatsapp-session/dual-carmen.ts";
import { buildGroupRosterNote } from "./carmen/whatsapp-session/group-roster.ts";
import {
  excludeCurrentTurnFromContext,
  fetchRecentChatContext,
} from "./carmen/whatsapp-session/chat-context.ts";
import {
  whatsappPictureBucket,
  withInboundPicture,
} from "./carmen/whatsapp-picture/turn.ts";
import { runCarmenAI } from "./carmen/whatsapp-session/run-ai.ts";
import { syncCarmenToAIConversation } from "./carmen/whatsapp-session/conversation-sync.ts";
import { logCarmenAutomationRun } from "./carmen/whatsapp-session/run-log.ts";
import { samePhone } from "./carmen/same-phone.ts";
import { settleUnaddressedTurn } from "./carmen/voice-retry.ts";
import {
  DEFAULT_ASSISTANT_NAME,
  orgAssistantName,
  personalAssistantName,
} from "./carmen/assistant-name.ts";
import { escapeRegExp } from "./carmen/whatsapp-session/call-words.ts";

// The webhooks, run-agent-task and project routes import these from this path.
export { findCarmenSessionAutomation } from "./carmen/whatsapp-session/session-automation.ts";
export { groupMessageInvokesCarmen } from "./carmen/whatsapp-session/group-invocation.ts";
export { findCarmenAgent } from "./carmen/whatsapp-session/find-carmen-agent.ts";
export { fetchKnownEntityNames } from "./carmen/whatsapp-session/known-entities.ts";
export { sendCarmenReplyViaActionStep } from "./carmen/whatsapp-session/reply-send.ts";
export { runCarmenAI } from "./carmen/whatsapp-session/run-ai.ts";
export type { CarmenContext } from "./carmen/whatsapp-session/contracts.ts";

/** The request Carmen answers when a picture came with nothing but her call word. */
const PICTURE_ONLY_TEXT = "[תמונה]";

// Top-level Carmen message handler. Returns whether the message was consumed by Carmen.
// Callers should NOT trigger other automations for the same message if `handled` is true.
export async function handleCarmenMessage(
  ctx: CarmenContext,
): Promise<CarmenHandleResult> {
  const origin = requireOriginChatId(ctx.chatId);
  if (!origin.ok) {
    console.error(
      "[carmen] refusing turn without chat_id — never route by speaker phone",
      {
        tenantId: ctx.tenantId,
        chatId: ctx.chatId,
        isGroup: ctx.isGroup,
      },
    );
    return { handled: false, reason: "missing_chat_id" };
  }
  if (origin.isGroup !== ctx.isGroup) {
    console.error(
      "[carmen] refusing turn: isGroup flag does not match chat JID",
      {
        tenantId: ctx.tenantId,
        chatId: origin.chatId,
        isGroup: ctx.isGroup,
      },
    );
    return { handled: true, outcome: "error" };
  }

  const {
    tenantId,
    integrationId,
    connectionUserId,
    followOwnerBrain,
    phoneNumber,
    sourcePhoneNumber,
    senderName,
    messageText,
    isIncoming,
    isManualOutgoing,
    isGroup,
    sourceChannel,
    connectionRole,
  } = ctx;
  const supabase: DbClient = ctx.supabase;
  const chatId = origin.chatId;

  const handlerStartedAt = Date.now();

  // Groups are supported — Carmen replies in the group chat.
  if (!isIncoming && !isManualOutgoing) {
    return { handled: false, reason: "not_user_message" };
  }

  const normalizedMsg = (messageText || "").trim().toLowerCase();
  // A personal line answers as its owner's character; the main line as the org's choice.
  const personaSource = linePersonaSource(connectionRole, connectionUserId);
  const linePersona = await loadPersona(supabase, tenantId, personaSource);
  const personaTrigger = await loadPersonaTrigger(
    supabase,
    tenantId,
    linePersona,
  );

  // Read configured timeout (defaults to 5 minutes). We need it both for find-active and start-session paths.
  // Look up the relevant automation up-front to get session_timeout_minutes & end_keyword.
  const earlyAutomation = await findCarmenSessionAutomation(
    supabase,
    tenantId,
    integrationId,
    {
      isGroup,
      chatId,
      phoneNumber,
      messageText,
      pinnedOnly: connectionRole === "secondary",
      personaTrigger,
    },
  );

  // HARD GUARD: if no flow-based Carmen automation is pinned to this integration,
  // Carmen must stay completely silent on this channel — even if a stale session
  // of this integration (or a legacy one with none) is still marked active.
  // Auto-end any such stale sessions so they can't keep the channel "warm".
  // Another integration's session is left alone: the same chat often reaches a
  // second line (the operator's Green API phone mirrors their DM to Carmen's
  // Manus number), and ending it there closed Carmen's live session (AIO-428).
  if (!earlyAutomation) {
    const activeSessionIds = supabase
      .from("carmen_whatsapp_sessions")
      .select("id, integration_id")
      .eq("tenant_id", tenantId)
      .eq("status", "active");
    const { data: active, error: staleError } = await whereConnectionUser(
      activeSessionIds,
      connectionUserId,
    )
      .eq("chat_id", chatId)
      .limit(5);
    if (staleError) {
      console.error("[carmen] stale session lookup failed", {
        tenantId,
        error: staleError.message,
      });
      return { handled: false, reason: "no_automation_for_integration" };
    }
    const sessions: Array<{ id: string; integration_id: string | null }> =
      active || [];
    const stale = sessions.filter((s) =>
      staleOnThisIntegration(s.integration_id, integrationId),
    );
    if (stale.length > 0) {
      const ids = stale.map((s) => s.id);
      await supabase
        .from("carmen_whatsapp_sessions")
        .update({ status: "ended", ended_at: new Date().toISOString() })
        .in("id", ids);
      console.log(
        "[carmen] No automation pinned to integration — ended stale sessions",
        { integrationId, ids },
      );
    }
    return { handled: false, reason: "no_automation_for_integration" };
  }

  const cfg = earlyAutomation?.configuration || {};

  if (connectionRole === "none") {
    return { handled: false, reason: "connection_role_none" };
  }
  if (connectionRole === "secondary") {
    const gate = secondaryCarmenGate({
      isIncoming,
      isManualOutgoing,
      isGroup,
      hasTrigger: messageHasTrigger(
        normalizedMsg,
        resolveTriggerKeywords(cfg, personaTrigger),
        personaTrigger,
      ),
      pinnedIntegrationId: cfg.carmen_integration_id ?? null,
      integrationId,
      scopeMode: cfg.carmen_scope_mode ?? null,
    });
    if (!gate.allow) {
      return { handled: false, reason: `secondary_${gate.reason}` };
    }
  }
  // Per-automation instructions for this conversation.
  const automationCtx = buildCarmenAutomationContext(earlyAutomation?.id, cfg);
  const idleMinutes =
    Number(cfg.session_timeout_minutes) > 0
      ? Number(cfg.session_timeout_minutes)
      : CARMEN_SESSION_IDLE_MINUTES_DEFAULT;

  let previewAgentId: string | null = (cfg.agent_id ?? null) || null;
  if (!previewAgentId) {
    const carmenAgentRow = await findCarmenAgent(supabase, tenantId);
    previewAgentId = carmenAgentRow?.id || null;
  }
  const accessContext = await loadCarmenAccessContext(
    supabase,
    tenantId,
    previewAgentId,
  );
  const mergedScope = mergeCarmenScopeConfig(
    cfg,
    accessContext.policy,
    accessContext.groupChatIds,
    { isGroup },
  );

  if (!isValidCarmenScopeMode(mergedScope.scopeMode)) {
    console.warn("[carmen] invalid effective scope", {
      tenantId,
      integrationId,
      automationId: earlyAutomation.id,
      scopeMode: mergedScope.scopeMode,
    });
    return { handled: false, reason: "invalid_scope_mode" };
  }

  const groupScope = isGroup
    ? groupScopeGate(mergedScope, cfg, sourceChannel)
    : null;

  let groupRowId: string | null = null;
  let groupLevel: GroupReplyLevel = DEFAULT_GROUP_REPLY_LEVEL;
  // GROUP SAFETY GATE: a blocked group must stay completely silent regardless
  // of provider, automation scope, or an already-warm Carmen session. Green API
  // checks this before calling us, but Manus reaches the shared handler directly,
  // so the shared layer is the only reliable enforcement point.
  if (isGroup) {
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
      return { handled: true, outcome: "active" };
    }
    if ((groupRows || []).some((row) => row.is_blocked === true)) {
      console.log("[carmen] Group is blocked; staying silent", {
        tenantId,
        chatId,
      });
      return { handled: true, outcome: "active" };
    }

    // A group is an authorized Carmen surface only after it is registered once
    // in this tenant. Client contacts are additionally restricted below to the
    // active client linked to the group; approved staff can also use registered
    // internal team groups such as "DMM דוד ואנה".
    const groupIds = (groupRows || []).map((row) => row.id).filter(Boolean);
    if (groupIds.length !== 1) {
      return { handled: false, reason: "group_not_uniquely_registered" };
    }
    groupRowId = groupIds[0];
    // The group's reply level (AIO-349): at automations_only Carmen never
    // talks there, while its messages are still stored and automations run.
    groupLevel = await loadGroupReplyLevel(supabase, {
      tenantId,
      groupId: groupRowId,
    });
    if (groupLevel === "automations_only") {
      console.log("[carmen] group answers automations only; staying silent", {
        tenantId,
        chatId,
      });
      return { handled: true, outcome: "active" };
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
      return { handled: false, reason: "group_not_addressed" };
    }

    // Before identity, so a group that was never opted in gets no reply at all.
    if (!groupScope?.allowed) {
      console.log("[carmen] group not opted in; staying silent", {
        tenantId,
        chatId,
        scopeMode: mergedScope.scopeMode,
        sourceChannel,
      });
      return { handled: false, reason: "group_requires_explicit_scope" };
    }
  }

  // 🔁 DUAL-CHANNEL GUARD: if the matched automation is pinned to a DIFFERENT integration
  // than the one currently invoking us (this happens when the operator's own Green API
  // instance receives the same conversation that Carmen's pinned Manus integration is
  // already handling — see foreignPhoneAllowed in findCarmenSessionAutomation), do NOT
  // create or update a parallel session here. The pinned-integration webhook owns this
  // conversation and will reply. Processing on both channels causes split histories,
  // duplicate replies, and silent drops via the mirror/echo guards.
  const automationPinnedIntegrationId = cfg.carmen_integration_id || null;
  if (
    automationPinnedIntegrationId &&
    integrationId &&
    automationPinnedIntegrationId !== integrationId
  ) {
    console.log("[CARMEN] Dropped: dual-channel duplicate, skipping", {
      tenantId,
      chatId,
      phoneNumber,
      callerIntegrationId: integrationId,
      pinnedIntegrationId: automationPinnedIntegrationId,
      isManualOutgoing,
      isIncoming,
    });
    return { handled: true, outcome: "active" };
  }

  let activeSession: CarmenSessionRow | null;
  try {
    activeSession = await findActiveCarmenSession(
      supabase,
      tenantId,
      chatId,
      connectionUserId,
      idleMinutes,
      integrationId,
    );
  } catch (error) {
    console.error("[carmen] cannot route without a session lookup", error);
    return { handled: true, outcome: "error" };
  }

  // Agent-switch guard: if there is an active session for a DIFFERENT automation and
  // the current message explicitly triggers the new automation's keyword (within the
  // first 80-char direct-address window), end the old session so the correct agent can
  // start a fresh one. Example: Carmen session open → user says "קלוד, check X" → Claude
  // session should start instead of Carmen continuing.
  if (
    activeSession &&
    earlyAutomation &&
    activeSession.automation_id !== earlyAutomation.id
  ) {
    const switchKeywords = resolveTriggerKeywords(
      earlyAutomation.configuration || {},
      personaTrigger,
    );
    if (messageHasTrigger(normalizedMsg, switchKeywords, personaTrigger)) {
      console.log(
        "[carmen] Agent switch: ending session for incoming keyword",
        {
          oldSession: activeSession.id,
          oldAutomation: activeSession.automation_id,
          newAutomation: earlyAutomation.id,
        },
      );
      await supabase
        .from("carmen_whatsapp_sessions")
        .update({ status: "ended", ended_at: new Date().toISOString() })
        .eq("id", activeSession.id);
      activeSession = null; // fall through to new-session creation for the correct agent
    }
  }

  // Outbound routing: the automation's configured action step (send_manus_message /
  // send_green_api_message), so the reply goes through the module the user picked and
  // through the client send guard, regardless of which webhook received the inbound
  // message. There is no direct-to-provider fallback (AIO-349): a refused or failed
  // send stays unsent, because the fallback skipped the guard.
  const routingAutomationId =
    activeSession?.automation_id || earlyAutomation?.id || null;
  const routedSend = async (
    toChatId: string,
    message: string,
  ): Promise<boolean> => {
    if (!originChatsMatch(toChatId, chatId)) {
      console.error(
        "[carmen] refusing to send to a different chat than this turn",
        {
          originating: chatId,
          attempted: toChatId,
        },
      );
      return false;
    }
    let sent = false;
    // Prefer the destination chat's phone so private replies never fan out to a
    // stale/hardcoded operator number (Ana DM must stay in Ana's thread).
    const replyPhone = isGroup
      ? phoneNumber
      : (toChatId || "").split("@")[0].replace(/\D/g, "") || phoneNumber;
    if (routingAutomationId) {
      sent = await sendCarmenReplyViaActionStep({
        supabase,
        automationId: routingAutomationId,
        tenantId,
        connectionUserId,
        chatId: toChatId,
        phoneNumber: replyPhone,
        isGroup,
        message,
        // The author of this turn: staff asking in this chat is the only
        // proof that lets Carmen's reply reach a client-side chat.
        sendRef: phoneNumber || null,
      });
    }
    if (!sent) {
      console.error("[carmen] reply not sent: no guarded route delivered it", {
        tenantId,
        chatId: toChatId,
        automationId: routingAutomationId,
      });
    }
    // Voice-in → voice-out: when the user spoke, Carmen also answers in a
    // voice note (fire-and-forget; the text reply above is the reliable path).
    if (sent && ctx.isVoiceMessage && ctx.sendVoice) {
      ctx
        .sendVoice(toChatId, message)
        .catch((e: unknown) =>
          console.error(
            "[carmen] voice reply failed (text was sent)",
            String(e),
          ),
        );
    }
    return sent;
  };

  // The group's own client addressed Carmen in a group that answers clients:
  // a fixed thank-you, never an AI answer, and the request goes to the team.
  const answerClientIntake = async (intake: {
    groupId: string;
    clientIds: Array<string>;
  }) => {
    await routedSend(chatId, CLIENT_INTAKE_REPLY_HE);
    await forwardClientRequest({
      db: supabase,
      tenantId,
      groupId: intake.groupId,
      clientIds: intake.clientIds,
      senderName,
      senderPhone: phoneNumber,
      message: messageText,
      sendAlert: async (phone, message) => {
        const result = await sendStaffAlert({
          supabase,
          supabaseUrl: Deno.env.get("SUPABASE_URL") ?? "",
          serviceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
          tenantId,
          phone,
          message,
        });
        if (!result.sent) {
          console.error("[carmen] client request not forwarded", {
            tenantId,
            status: result.status,
            error: result.error,
          });
        }
        return result.sent;
      },
    });
  };

  // Built once and passed to runCarmenAI so any subagent that Carmen spawns
  // during this turn can push its final result back into THIS WhatsApp chat
  // (without it, "I'm working in the background" turns into a dead end).
  const waNotify: CarmenWaNotify = {
    surface: "whatsapp",
    tenant_id: tenantId,
    automation_id: routingAutomationId,
    connection_user_id: connectionUserId,
    chat_id: chatId,
    phone_number: phoneNumber || null,
    is_group: isGroup,
  };

  // Authorization is independent from group scope. Being in a group where
  // Carmen is enabled does not grant the author permission to use her.
  let identityContext = "";
  // The phone run-ai-agent identifies the caller by: in a group, the author's
  // real phone (a LID resolved), so the tools scope to the same person.
  let callerPhone = phoneNumber;
  if (isGroup) {
    identityContext = buildGroupSenderContextNote(phoneNumber, senderName);
    const access = await resolveCarmenGroupIdentity(supabase, {
      tenantId,
      chatId,
      phoneNumber,
      senderName,
      allowedPhones: mergedScope.allowedPhones,
      policyPhoneEntries: mergedScope.policyPhones,
    });
    const clientAuthor =
      groupLevel === "client" && groupRowId
        ? await findGroupClientAuthor(supabase, {
            tenantId,
            groupId: groupRowId,
            phone: phoneNumber,
          })
        : null;
    if (clientAuthor && groupRowId) {
      await answerClientIntake({
        groupId: groupRowId,
        clientIds: clientAuthor.clientIds,
      });
      return { handled: true, outcome: "active" };
    }
    if (access.allowed && access.role === "client_contact") {
      // Only a group at the "client" level answers its client, and then only
      // through the intake above.
      console.log("[carmen] group does not answer clients; staying silent", {
        tenantId,
        chatId,
        groupLevel,
      });
      return { handled: true, outcome: "active" };
    }
    if (!access.allowed) {
      if (access.reply) {
        await routedSend(chatId, access.reply);
      }
      console.log("[carmen] group author blocked by identity access", {
        tenantId,
        chatId,
        phoneNumber,
        sourceChannel,
        reason: access.reason,
      });
      return { handled: true, outcome: "active" };
    }
    identityContext += access.context;
    callerPhone = access.phone;
    // Everything said in a client's group reaches the client (AIO-349).
    const audienceClient = await findGroupClientName(supabase, {
      tenantId,
      chatId,
    });
    if (audienceClient) {
      identityContext += clientGroupAudienceNote(audienceClient);
    }
    // Roster from Manus-group traffic only (own_instance). Helps Carmen address
    // known campaigners/contacts by participant_phone when they invoke her.
    if (sourceChannel === "own_instance") {
      try {
        identityContext += await buildObservedGroupMembersNote(
          supabase,
          tenantId,
          chatId,
        );
      } catch (rosterErr) {
        console.warn(
          "[carmen] observed members note failed (non-fatal)",
          rosterErr,
        );
      }
    }
    try {
      identityContext += await loadRelationshipNote(
        supabase,
        tenantId,
        phoneNumber,
      );
    } catch (noteErr) {
      console.warn("[carmen] relationship note failed (non-fatal)", noteErr);
    }
    try {
      identityContext += await loadGroupAgencyVoice(supabase, tenantId, chatId);
    } catch (voiceErr) {
      console.warn("[carmen] agency voice failed (non-fatal)", voiceErr);
    }
  }

  if (activeSession) {
    const configuredEnd =
      activeSession.end_keyword || cfg.end_keyword || "סיימנו כרמן";
    if (messageRequestsEnd(messageText, configuredEnd)) {
      await supabase
        .from("carmen_whatsapp_sessions")
        .update({ status: "ended", ended_at: new Date().toISOString() })
        .eq("id", activeSession.id);
      await routedSend(chatId, "סבבה, סיימנו 🙏");
      return { handled: true, outcome: "ended" };
    }

    // Short acknowledgement ("תודה" / "מעולה" / "ok") — don't reply, just keep session warm.
    // Prevents Carmen→thanks→Carmen ping-pong loops.
    if (isShortAck(messageText)) {
      console.log("[carmen] Dropping short ack to avoid loop", {
        session: activeSession.id,
        body: messageText,
      });
      await supabase
        .from("carmen_whatsapp_sessions")
        .update({ last_message_at: new Date().toISOString() })
        .eq("id", activeSession.id);
      return { handled: true, outcome: "active" };
    }

    // Meta-instruction noise pasted into chat — acknowledge silently, never echo back.
    if (looksLikeMetaInstruction(messageText)) {
      console.log("[carmen] Dropping meta-instruction message", {
        session: activeSession.id,
      });
      await supabase
        .from("carmen_whatsapp_sessions")
        .update({ last_message_at: new Date().toISOString() })
        .eq("id", activeSession.id);
      return { handled: true, outcome: "active" };
    }

    // 🔁 ECHO/LOOP GUARD: if the incoming text matches Carmen's own last assistant reply
    // (verbatim or as prefix), it's almost certainly a self-echo (provider mirrored our
    // send back as inbound). Ignore it to prevent an infinite reply loop.
    // No minimum length — short replies like "כן." mirror back too and were the main
    // source of "כן/כאן/כן/כאן" loops. We only require an exact equality OR strict
    // prefix match (not just any substring) so legitimate replies starting with the
    // same word still get through.
    const history = sessionHistoryEntries(activeSession.conversation_history);
    const lastReply = lastAssistantReply(history, Date.now());
    if (lastReply) {
      const a = lastReply.text;
      const b = String(messageText || "").trim();
      const ageMs = lastReply.ageMs;
      // Within a 90-second window after Carmen's reply, drop any inbound that
      // equals or strictly starts-with the assistant text — this is the provider
      // mirror echo. After 90s, only equality counts (so legitimate repeats are
      // still treated as new turns).
      const isExact = a === b;
      const isMirror = ageMs <= 90_000 && (a.startsWith(b) || b.startsWith(a));
      if (isExact || isMirror) {
        console.log(
          "[carmen] Dropping echoed assistant reply for session",
          activeSession.id,
          { ageMs, len: b.length },
        );
        await supabase
          .from("carmen_whatsapp_sessions")
          .update({ last_message_at: new Date().toISOString() })
          .eq("id", activeSession.id);
        return { handled: true, outcome: "active" };
      }
    }

    // Mirror guard: if the same body was sent by our API in the last 60s, this
    // event (whether reported as manual-outgoing on the sender's instance OR as
    // incoming on the recipient's instance) is the provider mirroring our send.
    // Drop it. Inbound symmetry is essential when the operator runs a parallel
    // Green API integration that receives Carmen's Manus replies as inbound.
    if ((isManualOutgoing || isIncoming) && messageText) {
      const since = new Date(Date.now() - 60_000).toISOString();
      const { data: recentApiSends } = await supabase
        .from("chat_messages")
        .select("id, sent_by_user_id, raw_provider_data")
        .eq("tenant_id", tenantId)
        .eq("direction", "outbound")
        .eq("message_text", messageText)
        .not("sent_by_user_id", "is", null)
        .gte("created_at", since)
        .limit(3);
      if (Array.isArray(recentApiSends) && recentApiSends.length > 0) {
        console.log("[carmen] Dropping mirror of recent API send", {
          session: activeSession.id,
          len: messageText.length,
          isManualOutgoing,
          isIncoming,
        });
        await supabase
          .from("carmen_whatsapp_sessions")
          .update({ last_message_at: new Date().toISOString() })
          .eq("id", activeSession.id);
        return { handled: true, outcome: "active" };
      }
    }

    const updatedHistory: Array<SessionTurn> = [
      ...history,
      {
        role: "user",
        content: messageText,
        timestamp: new Date().toISOString(),
      },
    ];

    // IMPORTANT: in groups, every message has a different author. Always prefer the
    // CURRENT sender's phone/name (so Carmen attributes correctly to David vs Daniel),
    // and only fall back to the session's original sender when the current one is missing.
    const effectivePhone = phoneNumber || activeSession.phone;
    const effectiveName = senderName || activeSession.sender_name;

    let carmenResponse: string;
    let groupNotes = "";
    try {
      if (isGroup) {
        const dual = await findDualCarmenClaims(supabase, tenantId, chatId);
        if (dual.others.length > 0) {
          const { data: myTenant } = await supabase
            .from("tenants")
            .select("name")
            .eq("id", tenantId)
            .maybeSingle();
          groupNotes += buildDualCarmenNote(
            myTenant?.name || "הארגון שלך",
            dual.others.map((o) => o.name),
          );
        }
        groupNotes += await buildGroupRosterNote(supabase, tenantId, chatId);
      }
      const recentContext = await fetchRecentChatContext(
        supabase,
        tenantId,
        chatId,
        isGroup,
        effectivePhone,
      );
      const mergedHistory = buildCarmenMergedHistory(recentContext, history);
      const isolationNote = `\n\n[בידוד שיחה] chat_id=${chatId}. עני רק בהקשר של השיחה הזו (סשן נוכחי). אל תגררי נושאים משיחות פרטיות/קבוצות אחרות או מימים קודמים אלא אם המשתמש ביקש במפורש לזכור.`;
      carmenResponse = await withInboundPicture(
        whatsappPictureBucket(supabase),
        tenantId,
        ctx.picture,
        (picture) =>
          runCarmenAI(
            supabase,
            activeSession.agent_id,
            tenantId,
            messageText +
              picture.note +
              groupNotes +
              identityContext +
              isolationNote,
            mergedHistory,
            callerPhone || effectivePhone,
            effectiveName,
            waNotify,
            // Only the automation that routes this session may contribute
            // instructions — never another automation's.
            routingAutomationId === earlyAutomation?.id ? automationCtx : null,
            personaSource,
            followOwnerBrain === true,
            picture.attachments,
          ),
      );
    } catch (err) {
      // AI failed twice (with retry). Stay silent — don't send "מצטערת..." to the user.
      // Keep the session warm so the next inbound message gets a fresh attempt.
      console.error("[carmen] AI call failed after retry, staying silent", {
        session: activeSession.id,
        err: String(err),
      });
      await supabase
        .from("carmen_whatsapp_sessions")
        .update({ last_message_at: new Date().toISOString() })
        .eq("id", activeSession.id);
      return { handled: true, outcome: "error" };
    }

    // Dual-Carmen groups: the model deferred to the other org's Carmen — stay silent.
    if (carmenResponse.includes(DUAL_CARMEN_SKIP)) {
      console.log("[carmen] dual-carmen skip (continue)", {
        session: activeSession.id,
        chatId,
      });
      await supabase
        .from("carmen_whatsapp_sessions")
        .update({ last_message_at: new Date().toISOString() })
        .eq("id", activeSession.id);
      return { handled: true, outcome: "deferred_to_other_carmen" };
    }

    // Output guard: if Carmen is about to "report" instructions, suppress it.
    if (looksLikeInstructionReport(carmenResponse)) {
      console.log("[carmen] Suppressing instruction-report reply", {
        session: activeSession.id,
      });
      await supabase
        .from("carmen_whatsapp_sessions")
        .update({ last_message_at: new Date().toISOString() })
        .eq("id", activeSession.id);
      return { handled: true, outcome: "active" };
    }

    updatedHistory.push({
      role: "assistant",
      content: carmenResponse,
      timestamp: new Date().toISOString(),
    });

    await supabase
      .from("carmen_whatsapp_sessions")
      .update({
        conversation_history: updatedHistory,
        last_message_at: new Date().toISOString(),
      })
      .eq("id", activeSession.id);
    await routedSend(chatId, carmenResponse);
    await syncCarmenToAIConversation(supabase, activeSession, updatedHistory);
    await logCarmenAutomationRun(
      supabase,
      activeSession.automation_id || earlyAutomation?.id,
      true,
      {
        source: "carmen_session",
        mode: "continue",
        chat_id: chatId,
        phone: phoneNumber,
        sender_name: senderName,
        message: messageText,
        is_group: isGroup,
      },
      carmenResponse,
      null,
      handlerStartedAt,
    );
    return { handled: true, outcome: "active" };
  }

  // No active session — any allowed 1:1/group message can start one, but only if it
  // includes the trigger keyword below. This is required for direct Manus chats where
  // the user's "כרמן" arrives as inbound to Carmen's number.

  // Don't open a brand-new session from an end-message ("סיימנו כרמן" / "תודה כרמן"),
  // even though it contains the trigger keyword. Same for short acks.
  if (messageRequestsEnd(messageText, cfg.end_keyword)) {
    return { handled: false, reason: "end_message_no_session" };
  }
  if (isShortAck(messageText)) {
    return { handled: false, reason: "ack_no_session" };
  }

  const carmenAutomation = earlyAutomation;
  if (!carmenAutomation) {
    return { handled: false, reason: "no_automation" };
  }

  // Legacy compatibility: filter by connection_user_id if set and integration not pinned.
  const pinnedIntegrationId =
    carmenAutomation.configuration?.carmen_integration_id;
  const pinnedConnectionUserId =
    carmenAutomation.configuration?.carmen_connection_user_id;
  if (
    !pinnedIntegrationId &&
    pinnedConnectionUserId &&
    pinnedConnectionUserId !== connectionUserId
  ) {
    return { handled: false, reason: "connection_user_filter" };
  }

  // Scope enforcement — merged policy (Agent → הרשאות שיחה) overrides automation when set
  const scopeMode = mergedScope.scopeMode;
  const allowedPhones: Array<string> = mergedScope.allowedPhones;
  const allowedGroups: Array<string> = mergedScope.allowedGroups;
  if (scopeMode === "specific_phone" && !isGroup) {
    // `sourcePhoneNumber` is the CONNECTED account — i.e. always the operator
    // themselves. On the operator's own OUTBOUND messages (isManualOutgoing) it
    // must NOT be used to match `carmen_allowed_phones`: otherwise every message
    // the operator sends to ANY third party (e.g. a private chat with a colleague)
    // self-matches and Carmen replies where she shouldn't. For inbound messages
    // behaviour is unchanged. Match the counterpart (phoneNumber/chatId) instead.
    const phoneCandidates = (
      [phoneNumber, chatId?.split("@")?.[0]] as Array<string | null | undefined>
    )
      .concat(isManualOutgoing ? [] : [sourcePhoneNumber])
      .map((p) => (p || "").replace(/[^0-9]/g, ""))
      .filter(Boolean);
    // Full last-nine-digit match: a short allowlist entry never admits by suffix.
    const isPhoneAllowed = allowedPhones.some((p: string) =>
      phoneCandidates.some((candidate: string) => samePhone(candidate, p)),
    );
    if (!isPhoneAllowed) {
      console.log("[carmen] blocked by scope_phone", {
        chatId,
        phoneNumber,
        sourcePhoneNumber,
        phoneCandidates,
      });
      return { handled: false, reason: "scope_phone" };
    }
  } else if (scopeMode === "specific_group") {
    const groupIdBare = chatId ? chatId.split("@")[0] : null;
    const groupMatches =
      isGroup &&
      allowedGroups.some(
        (g: string) => g === chatId || (groupIdBare && g === groupIdBare),
      );
    if (!groupMatches) {
      console.log("[carmen] blocked by scope_group", {
        chatId,
        isGroup,
        allowedGroups,
      });
      return { handled: false, reason: "scope_group" };
    }
  }

  // Sessions opened through open-member-groups mode are direct-address-only for
  // their whole lifetime (see the open_group gate in the continuation branch above).
  const openGroupStart =
    groupScope?.allowed === true && groupScope.openGroupStart;

  const triggerKeywords = resolveTriggerKeywords(
    carmenAutomation.configuration,
    personaTrigger,
  );
  const triggerKeyword = triggerKeywords[0]; // primary — used for prompt copy below
  const endKeywordConfig = String(
    carmenAutomation.configuration?.end_keyword || "סיימנו כרמן",
  );
  if (!messageHasTrigger(normalizedMsg, triggerKeywords, personaTrigger)) {
    return settleUnaddressedTurn(ctx, (reply) => routedSend(chatId, reply));
  }

  // Resolve agent
  let agentId = (carmenAutomation.configuration?.agent_id ?? null) || null;
  let agentName = DEFAULT_ASSISTANT_NAME;
  if (!agentId) {
    const carmenAgent = await findCarmenAgent(supabase, tenantId);
    if (carmenAgent) {
      agentId = carmenAgent.id;
      agentName = orgAssistantName(carmenAgent);
    }
  } else {
    const { data: agentRow } = await supabase
      .from("ai_agents")
      .select("name, metadata")
      .eq("id", agentId)
      .maybeSingle();
    if (agentRow) {
      agentName = orgAssistantName(agentRow);
    }
  }
  // The line's character names the agent: the owner's on their own line
  // (AIO-592), the org's on the main line (AIO-654).
  agentName = personalAssistantName(linePersona?.displayName, agentName);

  if (!agentId) {
    await routedSend(
      chatId,
      `שלום! זיהיתי שרצית לדבר עם ${agentName}, אך עדיין לא הוגדר סוכן AI. אנא פנה למנהל המערכת להגדרת הסוכן.`,
    );
    return { handled: true, outcome: "error" };
  }

  const { data: newSession, error: sessionError } = await supabase
    .from("carmen_whatsapp_sessions")
    .insert({
      tenant_id: tenantId,
      chat_id: chatId,
      phone: phoneNumber,
      sender_name: senderName || null,
      agent_id: agentId,
      connection_user_id: connectionUserId,
      conversation_history: [],
      status: "active",
      started_by_keyword: messageText,
      end_keyword: endKeywordConfig,
      automation_id: carmenAutomation.id,
      // Source identity: which channel opened this session, and whether it runs
      // in open-member-groups (direct-address-only) mode.
      integration_id: integrationId || null,
      open_group: openGroupStart,
    })
    .select()
    .single();

  if (sessionError || !newSession) {
    // 23505 = unique_violation on the "one active session per chat" partial index:
    // another concurrent webhook invocation already opened the session for this chat.
    // Treat that as success and let the existing session take this turn — never create
    // a duplicate or surface an error to the user.
    if (sessionError?.code === "23505") {
      let existing: CarmenSessionRow | null;
      try {
        existing = await findActiveCarmenSession(
          supabase,
          tenantId,
          chatId,
          connectionUserId,
          idleMinutes,
          integrationId,
        );
      } catch (error) {
        console.error("[carmen] cannot resolve session creation race", error);
        return { handled: true, outcome: "error" };
      }
      if (existing) {
        console.log(
          "[carmen] Lost create race — deferring to existing active session",
          { session: existing.id, chatId },
        );
        await supabase
          .from("carmen_whatsapp_sessions")
          .update({ last_message_at: new Date().toISOString() })
          .eq("id", existing.id);
        return { handled: true, outcome: "active" };
      }
    }
    console.error("Failed to create Carmen session:", sessionError);
    await routedSend(
      chatId,
      "מצטערת, אירעה שגיאה בהפעלת השיחה. נסה שוב בעוד מספר שניות.",
    );
    return { handled: true, outcome: "error" };
  }

  let contentAfterKeyword = messageText.replace(/🎤/g, ""); // strip the voice-transcript marker
  const ownKeywords = resolveTriggerKeywords(carmenAutomation.configuration);
  // A character's call word is removed only if it is what called Carmen; the
  // same or another call word later in the request stays (a name to write to).
  const invoking = invokingCallWord(
    contentAfterKeyword,
    triggerKeywords,
    ownKeywords,
  );
  for (const k of ownKeywords) {
    // Keywords are typed by admins and users, so they are matched literally.
    contentAfterKeyword = contentAfterKeyword.replace(
      new RegExp(escapeRegExp(k), "gi"),
      "",
    );
  }
  if (invoking) {
    contentAfterKeyword = withoutInvokingCallWord(
      contentAfterKeyword,
      new RegExp(escapeRegExp(invoking), "i"),
    );
  }
  contentAfterKeyword = contentAfterKeyword
    .replace(CARMEN_NAME_VARIANT_RE, "") // strip "קרמן"/"כארמן" voice spellings
    .trim();

  // A picture sent with the keyword is the request itself: Carmen answers it.
  if (ctx.picture && contentAfterKeyword.length <= 2) {
    contentAfterKeyword = PICTURE_ONLY_TEXT;
  }

  // If the user already asked a question after the keyword, answer it directly (single message).
  // Otherwise send a brief greeting only. Either way — save the assistant reply to history
  // so the echo-guard catches the provider mirroring it back.
  if (contentAfterKeyword.length > 2) {
    let groupNotes = "";
    if (isGroup) {
      const dual = await findDualCarmenClaims(supabase, tenantId, chatId);
      if (dual.others.length > 0) {
        const { data: myTenant } = await supabase
          .from("tenants")
          .select("name")
          .eq("id", tenantId)
          .maybeSingle();
        groupNotes += buildDualCarmenNote(
          myTenant?.name || "הארגון שלך",
          dual.others.map((o) => o.name),
        );
      }
      groupNotes += await buildGroupRosterNote(supabase, tenantId, chatId);
    }
    const recentContext = await fetchRecentChatContext(
      supabase,
      tenantId,
      chatId,
      isGroup,
      phoneNumber,
    );
    const mergedHistory = buildCarmenMergedHistory(recentContext, []);
    const isolationNote = `\n\n[בידוד שיחה] chat_id=${chatId}. עני רק בהקשר של השיחה הזו (סשן נוכחי). אל תגררי נושאים משיחות פרטיות/קבוצות אחרות או מימים קודמים אלא אם המשתמש ביקש במפורש לזכור.`;
    const carmenResponse = await withInboundPicture(
      whatsappPictureBucket(supabase),
      tenantId,
      ctx.picture,
      (picture) =>
        runCarmenAI(
          supabase,
          agentId,
          tenantId,
          contentAfterKeyword +
            picture.note +
            groupNotes +
            identityContext +
            isolationNote,
          mergedHistory,
          callerPhone,
          senderName,
          waNotify,
          automationCtx,
          personaSource,
          followOwnerBrain === true,
          picture.attachments,
        ),
    );

    if (carmenResponse.includes(DUAL_CARMEN_SKIP)) {
      console.log("[carmen] dual-carmen skip (session start)", {
        session: newSession.id,
        chatId,
      });
      return { handled: true, outcome: "deferred_to_other_carmen" };
    }

    const history: Array<SessionTurn> = [
      {
        role: "user",
        content: contentAfterKeyword,
        timestamp: new Date().toISOString(),
      },
      {
        role: "assistant",
        content: carmenResponse,
        timestamp: new Date().toISOString(),
      },
    ];
    await supabase
      .from("carmen_whatsapp_sessions")
      .update({
        conversation_history: history,
        last_message_at: new Date().toISOString(),
      })
      .eq("id", newSession.id);
    await routedSend(chatId, carmenResponse);
    await syncCarmenToAIConversation(supabase, newSession, history);
  } else if (
    isGroup &&
    !(await findDualCarmenClaims(supabase, tenantId, chatId)).iAmPrimary
  ) {
    // Dual-Carmen group + bare keyword (no content to judge relevance by):
    // only the deterministic primary tenant greets, so the user gets one hello.
    console.log("[carmen] dual-carmen bare-greeting skip (not primary)", {
      chatId,
      tenantId,
    });
    return { handled: true, outcome: "deferred_to_other_carmen" };
  } else {
    // Context-aware opener: load recent chat history so Carmen doesn't reintroduce
    // herself on every new session. If there's prior conversation, she picks up
    // naturally; otherwise she sends a normal first-time greeting.
    const recentContext = await fetchRecentChatContext(
      supabase,
      tenantId,
      chatId,
      isGroup,
      phoneNumber,
    );
    const priorContext = excludeCurrentTurnFromContext(
      recentContext,
      messageText,
    );
    const mergedHistory = buildCarmenMergedHistory(priorContext, []);
    const hasPriorContext = priorContext.length > 0;

    const openerPrompt = hasPriorContext
      ? `המשתמש פנה אלייך שוב במילת הטריגר "${triggerKeyword}" בלי לחזור על הבקשה. קראי את היסטוריית השיחה המצורפת לפי הסדר לפני שאת עונה. זה אינו מפגש ראשון: אסור לענות תשובה כללית כמו "כן, מה צריך?", "במה לעזור?" או "איך אפשר לעזור?". זהי את הבקשה, השאלה או הפעולה האחרונה שעדיין פתוחה והמשיכי ממנה באופן ענייני. אם חסר פרט, שאלי שאלת המשך ספציפית שמוכיחה שהבנת את הנושא. אם הכול כבר נסגר, התייחסי במפורש לנושא האחרון ושאלי שאלה ספציפית לגביו. אל תציגי את עצמך מחדש ואל תזכירי את מילת הסיום אלא אם נשאלת.`
      : `המשתמש פתח שיחה חדשה במילת הטריגר "${triggerKeyword}" בלי שאלה ספציפית. אין היסטוריית שיחה איתו. ברכי אותו במשפט קצר וטבעי ושאלי במה לעזור. ציין את מילת הסיום "${endKeywordConfig}" פעם אחת בלבד.`;

    let opener: string;
    try {
      opener = await runCarmenAI(
        supabase,
        agentId,
        tenantId,
        openerPrompt + identityContext,
        mergedHistory,
        callerPhone,
        senderName,
        waNotify,
        automationCtx,
        personaSource,
        followOwnerBrain === true,
      );
    } catch (err) {
      console.error("[CARMEN] contextual opener failed, falling back:", err);
      opener = hasPriorContext
        ? "אני קוראת את ההודעות האחרונות וממשיכה מהבקשה הקודמת."
        : `היי, ${agentName} כאן. מה תרצה לבדוק? (לסיום: "${endKeywordConfig}")`;
    }

    const history: Array<SessionTurn> = [
      {
        role: "assistant",
        content: opener,
        timestamp: new Date().toISOString(),
      },
    ];
    await supabase
      .from("carmen_whatsapp_sessions")
      .update({
        conversation_history: history,
        last_message_at: new Date().toISOString(),
      })
      .eq("id", newSession.id);
    await routedSend(chatId, opener);
    await syncCarmenToAIConversation(supabase, newSession, history);
  }

  await logCarmenAutomationRun(
    supabase,
    carmenAutomation.id,
    true,
    {
      source: "carmen_session",
      mode: "started",
      chat_id: chatId,
      phone: phoneNumber,
      sender_name: senderName,
      message: messageText,
      is_group: isGroup,
    },
    null,
    null,
    handlerStartedAt,
  );

  return { handled: true, outcome: "started" };
}

/**
 * Whether a session found on a line with no Carmen automation is that line's
 * own: it ran on this integration, or it predates integration pinning. A
 * caller that names no integration keeps ending every session of the chat.
 */
function staleOnThisIntegration(
  sessionIntegrationId: string | null | undefined,
  integrationId: string | null | undefined,
): boolean {
  return (
    !integrationId ||
    !sessionIntegrationId ||
    sessionIntegrationId === integrationId
  );
}
