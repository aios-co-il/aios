import type { DbClient } from "../../supabase-clients.ts";
import type { SessionTurn } from "../../carmen-session-history.ts";
import type { CarmenWaNotify } from "../../carmen-session-identity.ts";
import type { CarmenAutomationContext } from "../../carmen-connection-role.ts";
import { ORG_PERSONA_FIELD, type PersonaSource } from "../persona-runtime.ts";
import type { TurnPictureAttachment } from "../../../run-ai-agent/attachments/contract.ts";
import { PermanentError, isChatTurn } from "../../carmen-config.ts";
import {
  looksLikeInstructionReport,
  looksLikeMetaInstruction,
} from "./history-filter.ts";
import { serviceCallHeaders } from "../../edge-region.ts";
import { USE_BRAIN_PICK } from "../brain-engine/stored-pick.ts";

export async function runCarmenAI(
  supabase: DbClient,
  agentId: string | null,
  tenantId: string,
  userMessage: string,
  conversationHistory: Array<SessionTurn>,
  senderPhone?: string | null,
  senderName?: string | null,
  waNotify?: CarmenWaNotify | null,
  automationCtx?: CarmenAutomationContext | null,
  /** Whose character Carmen speaks as: the personal line's owner, or the org on its main line. */
  personaSource?: PersonaSource | null,
  /**
   * Whether the turn also runs on that owner's stored brain (AIO-654): asked
   * with the flag the in-app surfaces send, and resolved in run-ai-agent
   * (stored-brain-pick.ts) under the owner's own grants.
   */
  followOwnerBrain = false,
  /** A picture sent with the message, stored in the org's folder (whatsapp-picture/, AIO-683). */
  attachments: Array<TurnPictureAttachment> = [],
): Promise<string> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  // Filter meta-instruction noise out of history so the model doesn't "answer" it
  // again on every turn (root cause of Carmen reporting "ההנחיות נשמרו" in a loop).
  // Also drop any assistant turn that itself looks like an instruction-report — if it
  // ever got persisted, replaying it would re-trigger the same noise.
  const cleanHistory = conversationHistory
    .slice(-20)
    .filter(isChatTurn)
    .filter((m) => !(m.role === "user" && looksLikeMetaInstruction(m.content)))
    .filter(
      (m) => !(m.role === "assistant" && looksLikeInstructionReport(m.content)),
    )
    .map((m) => ({ role: m.role, content: m.content }));

  const body = JSON.stringify({
    agent_id: agentId,
    command_text: userMessage,
    conversation_history: cleanHistory,
    tenant_id: tenantId,
    user_name: senderName || "WhatsApp",
    lead_data: senderPhone
      ? {
          phone: senderPhone,
          channel: waNotify?.is_group ? "whatsapp_group" : "whatsapp_private",
        }
      : undefined,
    surface: "whatsapp",
    wa_notify: waNotify || null,
    // Admin-authored per-automation instructions (service-only in run-ai-agent).
    ...(automationCtx ? { carmen_automation: automationCtx } : {}),
    // Whose character to speak as (service-only in run-ai-agent).
    ...personaRequestFields(personaSource ?? null, followOwnerBrain),
    ...(attachments.length > 0 ? { attachments } : {}),
  });

  // Try once; retry once after 1s ONLY for transient failures (network error, 5xx,
  // empty output). A 4xx is deterministic — retrying just doubles the latency and the
  // load, so it throws immediately. The error carries the response body so the real
  // reason (from run-ai-agent's catch) reaches the webhook logs.
  async function attempt(): Promise<string> {
    const res = await fetch(`${supabaseUrl}/functions/v1/run-ai-agent`, {
      method: "POST",
      headers: serviceCallHeaders(serviceKey),
      body,
    });
    if (!res.ok) {
      const detail = (await res.text().catch(() => "")).slice(0, 300);
      const message = `run-ai-agent ${res.status}${detail ? ` — ${detail}` : ""}`;
      if (res.status >= 400 && res.status < 500) {
        throw new PermanentError(message);
      }
      throw new Error(message);
    }
    const data = await res.json();
    const out = (data?.output || "").toString().trim();
    if (!out) {
      throw new Error("run-ai-agent returned empty output");
    }
    return out;
  }

  try {
    return await attempt();
  } catch (firstErr) {
    console.error("❌ runCarmenAI attempt 1 failed:", firstErr);
    if (firstErr instanceof PermanentError) {
      throw firstErr;
    }
    await new Promise((r) => setTimeout(r, 1000));
    try {
      return await attempt();
    } catch (secondErr) {
      console.error("❌ runCarmenAI attempt 2 failed:", secondErr);
      throw secondErr;
    }
  }
}

/**
 * The run-ai-agent fields that name the turn's character: the personal line's
 * owner (and their stored brain when the webhook vouched for them), or the
 * organization on its main line, whose brain stays the agent's own.
 */
function personaRequestFields(
  source: PersonaSource | null,
  followOwnerBrain: boolean,
): Record<string, string | boolean> {
  if (source?.kind === "user") {
    return {
      persona_user_id: source.userId,
      ...(followOwnerBrain ? { [USE_BRAIN_PICK]: true } : {}),
    };
  }
  return source?.kind === "organization" ? { [ORG_PERSONA_FIELD]: true } : {};
}
