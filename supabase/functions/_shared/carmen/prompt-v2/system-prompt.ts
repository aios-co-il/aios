import type { AgentConfig, PromptBuildContext } from "./types.ts";
import { orgAssistantName } from "../assistant-name.ts";
import { buildAntiDeflection, buildIdentity } from "./identity.ts";
import {
  buildAntiHallucination,
  buildDashboardRules,
  buildReasoningFramework,
  buildSelfLearning,
  buildTaskTypeRules,
} from "./reasoning-rules.ts";
import {
  buildKnowledgeBaseRules,
  buildResponseStyle,
  buildSocialContentRules,
  buildWhatsAppRules,
} from "./style-rules.ts";
import {
  buildAdOpsCapabilities,
  buildBroadcastCapabilities,
  buildCalendarConferenceCapabilities,
  buildMeetingBotCapabilities,
} from "./capabilities.ts";
import { buildWhatsAppToolsCapabilities } from "../whatsapp-tools-prompt.ts";
import { buildModesAndSkills } from "./modes-and-skills.ts";
import { buildWritingStyle } from "./writing-style.ts";
import {
  buildCallerIdentity,
  buildDateTimeContext,
  buildLeadContext,
  buildMemoryContext,
  buildTenantContext,
} from "./run-context.ts";

// ─── Main Builder ────────────────────────────────────────────────────────────

/**
 * Build the complete V2 system prompt for Carmen.
 *
 * Key differences from V1:
 * 1. Structured reasoning framework (think → plan → execute → verify)
 * 2. Explicit error recovery instructions
 * 3. Better organized sections (modular, not one giant string)
 * 4. Same behavior as V1 for all existing features — modes, skills, memory, roles
 */
export function buildCarmenV2SystemPrompt(ctx: PromptBuildContext): string {
  const sections: Array<string> = [];
  const assistantName = orgAssistantName(ctx.agent);

  // 1. Identity
  if (ctx.agent.system_prompt) {
    sections.push(ctx.agent.system_prompt);
  } else {
    sections.push(buildIdentity(ctx.tenant.tenantName, assistantName));
  }

  // 2. NEW: Reasoning Framework (the core V2 upgrade)
  sections.push(buildReasoningFramework());

  // 3. Anti-hallucination rules
  sections.push(buildAntiHallucination());

  // 3b. Anti-deflection / anti-laziness rules
  sections.push(buildAntiDeflection());

  // 4–5. Task type rules, dashboard rules
  sections.push(buildTaskTypeRules(), buildDashboardRules());

  // 6–7. Self-learning, social content rules
  sections.push(buildSelfLearning(), buildSocialContentRules());
  // 7b. Ad-Ops capabilities (Meta + Google) + approval flow
  sections.push(buildAdOpsCapabilities());
  sections.push(buildCalendarConferenceCapabilities());
  sections.push(buildMeetingBotCapabilities(assistantName));
  sections.push(buildWhatsAppToolsCapabilities());

  // 7c. Broadcast (דיוור) capabilities
  sections.push(buildBroadcastCapabilities());

  // 8. Response style
  sections.push(buildResponseStyle(ctx.isWhatsApp));

  // 9. Modes & Skills (identical to V1)
  sections.push(
    buildModesAndSkills(
      ctx.taskMode,
      ctx.taskSkills,
      ctx.agent.active_modes || [],
      ctx.agent.active_skills || [],
    ),
  );

  // 10. Writing style
  sections.push(
    buildWritingStyle(ctx.agent.writing_style, ctx.agent.response_length),
  );

  // 11. Date/Time context
  sections.push(
    buildDateTimeContext(
      ctx.currentDate,
      ctx.currentTime,
      ctx.todayISO,
      ctx.tomorrowISO,
    ),
  );

  // 12. Tenant context
  sections.push(buildTenantContext(ctx.tenant));

  // 13. Memory
  sections.push(buildMemoryContext(ctx.memory));

  // 14. Lead context
  sections.push(buildLeadContext(ctx.leadData));

  // 15. WhatsApp-specific rules
  if (ctx.isWhatsApp) {
    sections.push(buildWhatsAppRules());
    sections.push(buildKnowledgeBaseRules());
  }

  // 16. Caller identity & role-based access
  if (ctx.caller) {
    sections.push(buildCallerIdentity(ctx.caller));
  }

  return sections.filter(Boolean).join("\n");
}

/**
 * Check if an agent should use the V2 prompt.
 * Looks for metadata.prompt_version === 'v2' in the agent config.
 */
export function shouldUseV2Prompt(agent: AgentConfig): boolean {
  return agent.metadata?.prompt_version === "v2";
}
