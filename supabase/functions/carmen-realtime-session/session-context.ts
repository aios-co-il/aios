import { serviceClient } from "../_shared/supabase-clients.ts";
import { callerAddressLine } from "../_shared/carmen/user-address.ts";
import { loadVoiceAgent, type VoiceAgent } from "./agent-profile.ts";
import {
  loadOrgBrief,
  type OrgBrief,
} from "../_shared/carmen/org-brief/brief.ts";
import { orgBriefInstructions } from "./org-brief-text.ts";
import {
  loadPronunciations,
  type Pronunciation,
} from "../_shared/carmen/pronunciations/dictionary.ts";
import { pronunciationInstructions } from "./pronunciations.ts";
import {
  type LastConversation,
  lastConversationInstructions,
  loadLastConversation,
} from "./last-conversation.ts";
import {
  loadWhatsAppChat,
  type WhatsAppChat,
  whatsAppChatInstructions,
} from "./whatsapp-chat.ts";
import {
  loadPulseBrief,
  type PulseBrief,
  pulseBriefInstructions,
} from "./pulse-brief.ts";
import { buildVoiceInstructions } from "./voice-instructions.ts";
import {
  loadVoiceProjectRoutes,
  projectRoutesInstructions,
  type VoiceProjectRoute,
} from "./project-routes-brief.ts";
import { hasOwnClaude, ownClaudeInstructions } from "./own-claude-brief.ts";
import { personaPromptSection } from "../_shared/carmen/persona-prompt.ts";
import {
  type PersonaSpeaker,
  loadPersonaSpeaker,
} from "../_shared/carmen/persona-speaker.ts";
import { DEFAULT_ASSISTANT_NAME } from "../_shared/carmen/assistant-name.ts";
import { pickGreeting } from "./greetings.ts";
import { withPersonaMood } from "./persona-mood.ts";
import { voiceBriefScope } from "./voice-scope.ts";
import {
  loadSharedMemory,
  type SharedMemoryItem,
  sharedMemoryPromptSection,
} from "../_shared/carmen/shared-memory.ts";

/** Carmen's settings, pronunciations and org brief for the session's tenant. */
export type SessionContext = {
  agent: VoiceAgent | null;
  pronunciations: Array<Pronunciation>;
  orgBrief: OrgBrief | null;
  /** The caller's last conversation with Carmen, so a new call continues it. */
  lastConversation: LastConversation | null;
  /** The caller's private WhatsApp chat with their projects, unless it is the last conversation. */
  whatsAppChat: WhatsAppChat | null;
  /** The latest campaign pulse for the clients the caller may hear about. */
  pulseBrief: PulseBrief | null;
  /**
   * The caller's effective character (AIO-570) with its gender: their pick,
   * else the organization's; null to stay Carmen. It writes the prompt section
   * and says the greeting.
   */
  speaker: PersonaSpeaker | null;
  /** The caller's own Claude projects, which the call can send requests to (aios#1624). */
  projectRoutes: Array<VoiceProjectRoute>;
  /** The caller connected their own Claude in this org. */
  ownClaude: boolean;
  /** What the caller's projects shared with Carmen; only for a caller who has projects (aios#1710). */
  sharedMemory: Array<SharedMemoryItem>;
};

/** Loads what both voice providers speak from; each part falls back on its own. */
export async function loadSessionContext(
  userId: string,
  requestedTenantId: unknown,
): Promise<SessionContext> {
  const db = serviceClient();
  const agent = await loadVoiceAgent(db, userId, requestedTenantId);
  if (!agent) {
    return {
      agent,
      pronunciations: [],
      orgBrief: null,
      lastConversation: null,
      whatsAppChat: null,
      pulseBrief: null,
      speaker: null,
      projectRoutes: [],
      ownClaude: false,
      sharedMemory: [],
    };
  }
  // The caller hears only the clients the brain would show them (manager: whole org).
  const scope = await voiceBriefScope(db, userId, agent.tenantId);
  const [
    pronunciations,
    orgBrief,
    lastConversation,
    whatsAppChat,
    pulseBrief,
    speaker,
    projectRoutes,
    ownClaude,
    sharedMemory,
  ] = await Promise.all([
    loadPronunciations(db, agent.tenantId),
    loadOrgBrief(db, agent.tenantId, new Date(), scope),
    loadLastConversation(db, userId, agent.tenantId),
    loadWhatsAppChat(db, userId, agent.tenantId),
    loadPulseBrief(db, agent.tenantId, scope),
    loadPersonaSpeaker(db, agent.tenantId, { kind: "effective", userId }),
    loadVoiceProjectRoutes(db, agent.tenantId, userId),
    hasOwnClaude(db, agent.tenantId, userId),
    loadSharedMemory(db, agent.tenantId, userId),
  ]);
  return {
    agent: withPersonaMood(agent, speaker),
    pronunciations,
    orgBrief,
    lastConversation,
    whatsAppChat:
      whatsAppChat?.conversationId === lastConversation?.id
        ? null
        : whatsAppChat,
    pulseBrief,
    speaker,
    projectRoutes,
    ownClaude,
    // Read in parallel to keep the call fast, kept only when the caller owns a project.
    sharedMemory: projectRoutes.length > 0 ? sharedMemory : [],
  };
}

/** The session's instructions: persona and voice rules, org brief, pulse, last conversation, pronunciations. */
export function sessionInstructions(
  context: SessionContext,
  addressLine: string,
): string {
  return [
    buildVoiceInstructions(context.agent?.profile ?? null, addressLine),
    context.speaker ? personaPromptSection(context.speaker).trim() : "",
    context.orgBrief ? orgBriefInstructions(context.orgBrief) : "",
    context.pulseBrief ? pulseBriefInstructions(context.pulseBrief) : "",
    projectRoutesInstructions(context.projectRoutes),
    // A project the caller has may take the question first, so only without one is it promised.
    context.ownClaude && context.projectRoutes.length === 0
      ? ownClaudeInstructions()
      : "",
    sharedMemoryPromptSection(context.sharedMemory),
    context.whatsAppChat ? whatsAppChatInstructions(context.whatsAppChat) : "",
    context.lastConversation
      ? lastConversationInstructions(context.lastConversation)
      : "",
    pronunciationInstructions(context.pronunciations),
  ]
    .filter(Boolean)
    .join("\n");
}

/** The call's opening line, said by the session's character (ElevenLabs `first_message`, OpenAI `greeting`). */
export function sessionGreeting(context: SessionContext): string {
  return pickGreeting(
    context.speaker,
    Math.random,
    context.agent?.profile.assistantName ?? DEFAULT_ASSISTANT_NAME,
  );
}

/**
 * How Carmen addresses the caller: their profile name and gender (Hebrew verbs carry gender),
 * the plural when the gender is unknown or the profile can't be read.
 */
export function loadCallerAddress(userId: string): Promise<string> {
  return callerAddressLine(serviceClient(), userId, null);
}
